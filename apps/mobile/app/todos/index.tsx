import { createAuthenticatedClient } from "@/lib/auth";
import { TodoChatPanel } from "@/components/todo-chat-panel";
import type { Todo, TodoCategory, TodoStatus } from "@myapp/shared";
import { colors, spacing } from "@/lib/theme";
import { Link } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

const STATUS_LABELS: Record<TodoStatus, string> = {
  todo: "To do",
  in_progress: "In progress",
  done: "Done",
};

export default function TodosScreen() {
  const [category, setCategory] = useState<TodoCategory>("personal");
  const [todos, setTodos] = useState<Todo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string>();
  const [title, setTitle] = useState("");
  const [showForm, setShowForm] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const api = await createAuthenticatedClient();
      setTodos(await api.getTodos(category));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load");
    } finally {
      setLoading(false);
    }
  }, [category]);

  useEffect(() => {
    load();
  }, [load]);

  async function createTodo() {
    if (!title.trim()) return;
    try {
      const api = await createAuthenticatedClient();
      await api.createTodo({ title: title.trim(), category });
      setTitle("");
      setShowForm(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to create");
    }
  }

  async function cycleStatus(id: string, current: TodoStatus) {
    const order: TodoStatus[] = ["todo", "in_progress", "done"];
    const next = order[(order.indexOf(current) + 1) % order.length];
    try {
      const api = await createAuthenticatedClient();
      await api.updateTodo(id, { status: next });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to update");
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        {(["personal", "work"] as TodoCategory[]).map((cat) => (
          <Pressable
            key={cat}
            style={[
              styles.tab,
              category === cat &&
                (cat === "personal" ? styles.tabPersonal : styles.tabWork),
            ]}
            onPress={() => setCategory(cat)}
          >
            <Text
              style={[
                styles.tabText,
                category === cat && styles.tabTextActive,
              ]}
            >
              {cat === "personal" ? "Personal" : "Work"}
            </Text>
          </Pressable>
        ))}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}

      {showForm && (
        <View style={styles.form}>
          <TextInput
            style={styles.input}
            value={title}
            onChangeText={setTitle}
            placeholder="Task title"
            placeholderTextColor={colors.muted}
          />
          <View style={styles.formActions}>
            <Pressable style={styles.createBtn} onPress={createTodo}>
              <Text style={styles.createBtnText}>Create</Text>
            </Pressable>
            <Pressable onPress={() => setShowForm(false)}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      )}

      <Pressable style={styles.addBtn} onPress={() => setShowForm(!showForm)}>
        <Text style={styles.addBtnText}>+ New task</Text>
      </Pressable>

      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginTop: 24 }} />
      ) : (
        <FlatList
          data={todos}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>No {category} tasks yet.</Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Link href={`/todos/${item.id}`} asChild>
                <Pressable style={styles.cardBody}>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardMeta}>
                    {item.commentCount} comments · {STATUS_LABELS[item.status]}
                  </Text>
                </Pressable>
              </Link>
              <Pressable
                style={styles.statusBtn}
                onPress={() => cycleStatus(item.id, item.status)}
              >
                <Text style={styles.statusBtnText}>Status</Text>
              </Pressable>
            </View>
          )}
        />
      )}

      <TodoChatPanel category={category} onTodoCreated={load} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  tabs: {
    flexDirection: "row",
    margin: spacing.md,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: "hidden",
  },
  tab: { flex: 1, paddingVertical: spacing.sm, alignItems: "center" },
  tabPersonal: { backgroundColor: "#4f46e5" },
  tabWork: { backgroundColor: "#d97706" },
  tabText: { color: colors.muted, fontSize: 14, fontWeight: "600" },
  tabTextActive: { color: "#fff" },
  error: { color: colors.error, paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  form: { paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: spacing.sm,
    color: colors.foreground,
    marginBottom: spacing.sm,
  },
  formActions: { flexDirection: "row", gap: spacing.md, alignItems: "center" },
  createBtn: {
    backgroundColor: colors.accent,
    borderRadius: 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  createBtnText: { color: "#fff", fontWeight: "600" },
  cancelText: { color: colors.muted },
  addBtn: { marginHorizontal: spacing.md, marginBottom: spacing.sm },
  addBtnText: { color: colors.accent, fontWeight: "600" },
  list: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.lg },
  empty: { color: colors.muted, textAlign: "center", marginTop: spacing.xl },
  card: {
    flexDirection: "row",
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    backgroundColor: colors.surface,
    overflow: "hidden",
  },
  cardBody: { flex: 1, padding: spacing.md },
  cardTitle: { color: colors.foreground, fontWeight: "600", fontSize: 16 },
  cardMeta: { color: colors.muted, fontSize: 12, marginTop: 4 },
  statusBtn: {
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    borderLeftWidth: 1,
    borderLeftColor: colors.border,
  },
  statusBtnText: { color: colors.accent, fontSize: 12 },
});
