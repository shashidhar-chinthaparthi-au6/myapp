import { createAuthenticatedClient } from "@/lib/auth";
import type { TodoDetail, TodoStatus } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

export default function TodoDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [todo, setTodo] = useState<TodoDetail | null>(null);
  const [comment, setComment] = useState("");
  const [error, setError] = useState<string>();
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    try {
      const api = await createAuthenticatedClient();
      setTodo(await api.getTodo(id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function addComment() {
    if (!id || !comment.trim()) return;
    setSaving(true);
    try {
      const api = await createAuthenticatedClient();
      await api.addComment(id, { content: comment.trim() });
      setComment("");
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add comment");
    } finally {
      setSaving(false);
    }
  }

  async function updateStatus(status: TodoStatus) {
    if (!id) return;
    try {
      const api = await createAuthenticatedClient();
      await api.updateTodo(id, { status });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update");
    }
  }

  if (!todo) {
    return (
      <View style={styles.centered}>
        {error ? (
          <Text style={styles.error}>{error}</Text>
        ) : (
          <ActivityIndicator color={colors.accent} />
        )}
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.badges}>
        <Text style={styles.badge}>{todo.category}</Text>
        <Pressable onPress={() => updateStatus("in_progress")}>
          <Text style={styles.badge}>{todo.status}</Text>
        </Pressable>
      </View>
      <Text style={styles.title}>{todo.title}</Text>
      {todo.description ? (
        <Text style={styles.description}>{todo.description}</Text>
      ) : null}

      <Text style={styles.sectionTitle}>
        Comments ({todo.comments.length})
      </Text>
      <FlatList
        data={todo.comments}
        keyExtractor={(c) => c.id}
        scrollEnabled={false}
        ListEmptyComponent={
          <Text style={styles.emptyComments}>No comments yet.</Text>
        }
        renderItem={({ item }) => (
          <View style={styles.comment}>
            <Text style={styles.commentAuthor}>{item.authorName}</Text>
            <Text style={styles.commentBody}>{item.content}</Text>
          </View>
        )}
      />

      <View style={styles.commentForm}>
        <TextInput
          style={styles.input}
          value={comment}
          onChangeText={setComment}
          placeholder="Add a comment..."
          placeholderTextColor={colors.muted}
        />
        <Pressable
          style={[styles.addBtn, saving && styles.disabled]}
          onPress={addComment}
          disabled={saving}
        >
          <Text style={styles.addBtnText}>{saving ? "..." : "Add"}</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.background,
  },
  badges: { flexDirection: "row", gap: spacing.sm, marginBottom: spacing.sm },
  badge: {
    fontSize: 12,
    color: colors.accent,
    textTransform: "capitalize",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  description: {
    color: colors.muted,
    marginBottom: spacing.lg,
    lineHeight: 22,
  },
  sectionTitle: {
    fontWeight: "600",
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  emptyComments: { color: colors.muted, fontSize: 13, marginBottom: spacing.md },
  comment: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    marginBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  commentAuthor: { color: colors.accent, fontSize: 12, fontWeight: "600" },
  commentBody: { color: colors.foreground, marginTop: 4 },
  commentForm: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    color: colors.foreground,
  },
  addBtn: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    justifyContent: "center",
  },
  addBtnText: { color: "#fff", fontWeight: "600" },
  disabled: { opacity: 0.5 },
  error: { color: colors.error },
});
