import type { ChatAttachmentRef, ChatFeature } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";

function formatSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function ChatAttachmentList({
  attachments,
  getUrl,
  align = "start",
  onOpen,
}: {
  attachments: ChatAttachmentRef[];
  getUrl?: (id: string) => string;
  align?: "start" | "end";
  onOpen?: (id: string) => void;
}) {
  if (!attachments.length) return null;

  return (
    <View
      style={[
        styles.list,
        align === "end" ? styles.listEnd : styles.listStart,
      ]}
    >
      {attachments.map((file) => {
        const content = (
          <Text style={styles.chipText} numberOfLines={1}>
            📎 {file.name} ({formatSize(file.size)})
          </Text>
        );

        if (onOpen) {
          return (
            <Pressable
              key={file.id}
              style={styles.chip}
              onPress={() => onOpen(file.id)}
            >
              {content}
            </Pressable>
          );
        }

        if (getUrl) {
          return (
            <Pressable
              key={file.id}
              style={styles.chip}
              onPress={() => Linking.openURL(getUrl(file.id))}
            >
              {content}
            </Pressable>
          );
        }

        return (
          <View key={file.id} style={styles.chip}>
            {content}
          </View>
        );
      })}
    </View>
  );
}

export function PendingAttachmentChips({
  attachments,
  uploading,
  onRemove,
}: {
  attachments: ChatAttachmentRef[];
  uploading?: boolean;
  onRemove: (id: string) => void;
}) {
  if (!attachments.length && !uploading) return null;

  return (
    <View style={styles.pendingRow}>
      {attachments.map((file) => (
        <View key={file.id} style={styles.pendingChip}>
          <Text style={styles.pendingName} numberOfLines={1}>
            {file.name}
          </Text>
          <Pressable onPress={() => onRemove(file.id)} hitSlop={8}>
            <Text style={styles.removeBtn}>×</Text>
          </Pressable>
        </View>
      ))}
      {uploading ? (
        <Text style={styles.uploading}>Uploading...</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  listStart: { justifyContent: "flex-start" },
  listEnd: { justifyContent: "flex-end" },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    maxWidth: "100%",
    backgroundColor: colors.background,
  },
  chipText: { color: colors.muted, fontSize: 11 },
  pendingRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  pendingChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 999,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    maxWidth: "70%",
    backgroundColor: colors.background,
  },
  pendingName: { color: colors.foreground, fontSize: 11, flexShrink: 1 },
  removeBtn: { color: colors.muted, fontSize: 16, lineHeight: 16 },
  uploading: { color: colors.muted, fontSize: 11, alignSelf: "center" },
});
