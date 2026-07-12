import { runAgentJob, type AgentConfig } from "@myapp/agent";
import { providerRegistry } from "@myapp/ai";
import { AIPreset, AgentRun, Conversation } from "@myapp/db";
import {
  chatRequestSchema,
  estimateTokens,
  getOutputTokenLimit,
  shouldRunAgent,
} from "@myapp/shared";
import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/auth";
import { getGitHubToken, getVercelToken } from "@/lib/tokens";

export async function POST(request: Request) {
  try {
    const user = await getAuthUser(request);
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { message, conversationId, presetId } = parsed.data;

    let preset = presetId
      ? await AIPreset.findOne({ _id: presetId, userId: user._id })
      : await AIPreset.findOne({ userId: user._id, isDefault: true });

    if (!preset) {
      preset = await AIPreset.findOne({ userId: user._id });
    }

    if (!preset) {
      return NextResponse.json(
        {
          error:
            "No AI preset found. Create one in Settings with your Sarvam model.",
        },
        { status: 400 }
      );
    }

    if (shouldRunAgent(message)) {
      if (!user.connectedRepo) {
        return NextResponse.json(
          {
            error:
              "Connect your GitHub repo in Integrations first, then ask again. Example: 'create a sidebar with profile'",
          },
          { status: 400 }
        );
      }
      const githubToken = getGitHubToken(user);
      if (!githubToken) {
        return NextResponse.json(
          { error: "GitHub not connected" },
          { status: 400 }
        );
      }

      const run = await AgentRun.create({
        userId: user._id,
        conversationId,
        prompt: message,
        repoUrl: user.connectedRepo.url,
        repoFullName: user.connectedRepo.fullName,
        status: "pending",
        logs: ["Dev mode: starting agent..."],
      });

      const config: AgentConfig = {
        runId: run._id.toString(),
        prompt: message,
        repoUrl: user.connectedRepo.url,
        repoFullName: user.connectedRepo.fullName,
        defaultBranch: user.connectedRepo.defaultBranch,
        githubToken,
        vercelToken: getVercelToken(user) ?? undefined,
        vercelProjectName: user.vercelProjectName ?? undefined,
        provider: preset.provider,
        model: preset.model,
        temperature: preset.temperature,
      };

      runAgentJob(config).catch(console.error);

      const encoder = new TextEncoder();
      const stream = new ReadableStream({
        start(controller) {
          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                content: `Starting code agent for \`${user.connectedRepo!.fullName}\`…\n\nI'll update this chat with progress, then ask you to approve before push/deploy.`,
                agentRunId: run._id.toString(),
              })}\n\n`
            )
          );
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
          controller.close();
        },
      });

      return new Response(stream, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache",
          Connection: "keep-alive",
        },
      });
    }

    const provider = providerRegistry.getProvider(preset.provider);
    if (!provider.isConfigured()) {
      return NextResponse.json(
        { error: `${provider.name} is not configured. Add API key to .env` },
        { status: 400 }
      );
    }

    let conversation = conversationId
      ? await Conversation.findOne({ _id: conversationId, userId: user._id })
      : null;

    if (!conversation) {
      conversation = await Conversation.create({
        userId: user._id,
        title: message.slice(0, 60),
        presetId: preset._id,
        messages: [],
      });
    }

    conversation.messages.push({ role: "user", content: message });
    if (conversation.title === "New conversation") {
      conversation.title = message.slice(0, 60);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        let assistantContent = "";

        try {
          const generator = provider.chat(conversation!.messages, {
            model: preset!.model,
            temperature: preset!.temperature,
            maxTokens: getOutputTokenLimit(
              preset!.model,
              preset!.maxTokens ?? undefined
            ),
            reasoningEffort: preset!.reasoningEffort ?? undefined,
          });

          for await (const chunk of generator) {
            assistantContent += chunk;
            controller.enqueue(
              encoder.encode(`data: ${JSON.stringify({ content: chunk })}\n\n`)
            );
          }

          conversation!.messages.push({
            role: "assistant",
            content: assistantContent,
          });
          await conversation!.save();

          const promptTokens = estimateTokens(
            conversation!.messages
              .slice(0, -1)
              .map((m: { content: string }) => m.content)
              .join("\n")
          );
          const completionTokens = estimateTokens(assistantContent);

          controller.enqueue(
            encoder.encode(
              `data: ${JSON.stringify({
                conversationId: conversation!._id.toString(),
                usage: {
                  promptTokens,
                  completionTokens,
                  totalTokens: promptTokens + completionTokens,
                },
              })}\n\n`
            )
          );
          controller.enqueue(encoder.encode("data: [DONE]\n\n"));
        } catch (error) {
          const msg =
            error instanceof Error ? error.message : "Chat stream failed";
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify({ error: msg })}\n\n`)
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Chat failed" },
      { status: 500 }
    );
  }
}
