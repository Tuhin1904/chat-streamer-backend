import { createClient, Client } from "@libsql/client";

export const db: Client = createClient({
  url: process.env.DATABASE_URL || "file:dev.db",
});

let isInitialized = false;

/**
 * Initializes tables if they don't exist
 */
export async function initDb(): Promise<void> {
  if (isInitialized) return;

  await db.execute("PRAGMA foreign_keys = ON;");

  await db.execute(`
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      chat_id TEXT NOT NULL,
      sender TEXT NOT NULL,
      text TEXT NOT NULL,
      is_filtered INTEGER DEFAULT 0,
      created_at INTEGER NOT NULL,
      FOREIGN KEY (chat_id) REFERENCES chats (id) ON DELETE CASCADE
    );
  `);

  isInitialized = true;
}

export interface DbChat {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  messageCount?: number;
}

export interface DbMessage {
  id: string;
  chatId: string;
  sender: "user" | "bot";
  text: string;
  isFiltered: boolean;
  createdAt: number;
}

// 1. Fetch all chats
export async function getAllChats(): Promise<DbChat[]> {
  await initDb();
  const res = await db.execute(`
    SELECT c.id, c.title, c.created_at as createdAt, c.updated_at as updatedAt,
           COUNT(m.id) as messageCount
    FROM chats c
    LEFT JOIN messages m ON m.chat_id = c.id
    GROUP BY c.id
    ORDER BY c.updated_at DESC;
  `);

  return res.rows.map((row) => ({
    id: String(row.id),
    title: String(row.title),
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
    messageCount: Number(row.messageCount || 0),
  }));
}

// 2. Create a new chat
export async function createChat(id: string, title: string): Promise<DbChat> {
  await initDb();
  const now = Date.now();
  await db.execute({
    sql: `INSERT INTO chats (id, title, created_at, updated_at) VALUES (?, ?, ?, ?)`,
    args: [id, title, now, now],
  });

  return { id, title, createdAt: now, updatedAt: now, messageCount: 0 };
}

// 3. Get single chat by id with its messages
export async function getChatById(
  id: string
): Promise<{ chat: DbChat; messages: DbMessage[] } | null> {
  await initDb();
  const chatRes = await db.execute({
    sql: `SELECT id, title, created_at as createdAt, updated_at as updatedAt FROM chats WHERE id = ?`,
    args: [id],
  });

  if (chatRes.rows.length === 0) return null;

  const chatRow = chatRes.rows[0];
  const chat: DbChat = {
    id: String(chatRow.id),
    title: String(chatRow.title),
    createdAt: Number(chatRow.createdAt),
    updatedAt: Number(chatRow.updatedAt),
  };

  const messagesRes = await db.execute({
    sql: `SELECT id, chat_id as chatId, sender, text, is_filtered as isFiltered, created_at as createdAt
          FROM messages WHERE chat_id = ? ORDER BY created_at ASC`,
    args: [id],
  });

  const messages: DbMessage[] = messagesRes.rows.map((row) => ({
    id: String(row.id),
    chatId: String(row.chatId),
    sender: row.sender === "user" ? "user" : "bot",
    text: String(row.text),
    isFiltered: Boolean(row.isFiltered),
    createdAt: Number(row.createdAt),
  }));

  return { chat, messages };
}

// 4. Delete chat by ID
export async function deleteChat(id: string): Promise<boolean> {
  await initDb();
  await db.execute({
    sql: `DELETE FROM messages WHERE chat_id = ?`,
    args: [id],
  });
  const res = await db.execute({
    sql: `DELETE FROM chats WHERE id = ?`,
    args: [id],
  });
  return res.rowsAffected > 0;
}

// 5. Update chat title
export async function updateChatTitle(id: string, title: string): Promise<void> {
  await initDb();
  await db.execute({
    sql: `UPDATE chats SET title = ?, updated_at = ? WHERE id = ?`,
    args: [title, Date.now(), id],
  });
}

// 6. Insert a message into a chat
export async function insertMessage(msg: {
  id: string;
  chatId: string;
  sender: "user" | "bot";
  text: string;
  isFiltered?: boolean;
}): Promise<DbMessage> {
  await initDb();
  const now = Date.now();
  await db.execute({
    sql: `INSERT INTO messages (id, chat_id, sender, text, is_filtered, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
    args: [msg.id, msg.chatId, msg.sender, msg.text, msg.isFiltered ? 1 : 0, now],
  });

  await db.execute({
    sql: `UPDATE chats SET updated_at = ? WHERE id = ?`,
    args: [now, msg.chatId],
  });

  return {
    id: msg.id,
    chatId: msg.chatId,
    sender: msg.sender,
    text: msg.text,
    isFiltered: Boolean(msg.isFiltered),
    createdAt: now,
  };
}

// 7. Get messages for a chat
export async function getMessagesByChatId(chatId: string): Promise<DbMessage[]> {
  await initDb();
  const res = await db.execute({
    sql: `SELECT id, chat_id as chatId, sender, text, is_filtered as isFiltered, created_at as createdAt
          FROM messages WHERE chat_id = ? ORDER BY created_at ASC`,
    args: [chatId],
  });

  return res.rows.map((row) => ({
    id: String(row.id),
    chatId: String(row.chatId),
    sender: row.sender === "user" ? "user" : "bot",
    text: String(row.text),
    isFiltered: Boolean(row.isFiltered),
    createdAt: Number(row.createdAt),
  }));
}
