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
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at INTEGER NOT NULL
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS chats (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT NOT NULL,
      created_at INTEGER NOT NULL,
      updated_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
    );
  `);

  // Safe migration for existing databases created before user_id was added to chats
  const chatColumns = await db.execute("PRAGMA table_info(chats);");
  const hasUserIdColumn = chatColumns.rows.some((row) => String(row.name) === "user_id");
  if (!hasUserIdColumn) {
    await db.execute(
      "ALTER TABLE chats ADD COLUMN user_id TEXT REFERENCES users (id) ON DELETE CASCADE;"
    );
  }

  await db.execute("CREATE INDEX IF NOT EXISTS idx_chats_user_id ON chats (user_id);");
  await db.execute("CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);");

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

export interface DbUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  createdAt: number;
}

export interface DbPublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
}

export interface DbChat {
  id: string;
  userId: string | null;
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

// --- Users & Sessions ---

export async function createUser(user: {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
}): Promise<DbPublicUser> {
  await initDb();
  const now = Date.now();
  await db.execute({
    sql: `INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)`,
    args: [user.id, user.name, user.email, user.passwordHash, now],
  });

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    createdAt: now,
  };
}

export async function getUserByEmail(email: string): Promise<DbUser | null> {
  await initDb();
  const res = await db.execute({
    sql: `SELECT id, name, email, password_hash as passwordHash, created_at as createdAt
          FROM users WHERE email = ?`,
    args: [email],
  });

  if (res.rows.length === 0) return null;
  const row = res.rows[0];
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    passwordHash: String(row.passwordHash),
    createdAt: Number(row.createdAt),
  };
}

export async function createSession(
  tokenHash: string,
  userId: string,
  expiresAt: number
): Promise<void> {
  await initDb();
  await db.execute({
    sql: `INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)`,
    args: [tokenHash, userId, Date.now(), expiresAt],
  });
}

export async function getUserBySessionTokenHash(tokenHash: string): Promise<DbPublicUser | null> {
  await initDb();
  const res = await db.execute({
    sql: `SELECT u.id, u.name, u.email, u.created_at as createdAt, s.expires_at as expiresAt
          FROM sessions s
          INNER JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ?`,
    args: [tokenHash],
  });

  if (res.rows.length === 0) return null;
  const row = res.rows[0];

  if (Number(row.expiresAt) <= Date.now()) {
    await deleteSession(tokenHash);
    return null;
  }

  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    createdAt: Number(row.createdAt),
  };
}

export async function deleteSession(tokenHash: string): Promise<void> {
  await initDb();
  await db.execute({
    sql: `DELETE FROM sessions WHERE token_hash = ?`,
    args: [tokenHash],
  });
}

// --- Chats ---

// 1. Fetch all chats for a user
export async function getAllChats(userId: string): Promise<DbChat[]> {
  await initDb();
  const res = await db.execute({
    sql: `
      SELECT c.id, c.user_id as userId, c.title, c.created_at as createdAt, c.updated_at as updatedAt,
             COUNT(m.id) as messageCount
      FROM chats c
      LEFT JOIN messages m ON m.chat_id = c.id
      WHERE c.user_id = ?
      GROUP BY c.id
      ORDER BY c.updated_at DESC;
    `,
    args: [userId],
  });

  return res.rows.map((row) => ({
    id: String(row.id),
    userId: row.userId ? String(row.userId) : null,
    title: String(row.title),
    createdAt: Number(row.createdAt),
    updatedAt: Number(row.updatedAt),
    messageCount: Number(row.messageCount || 0),
  }));
}

// 2. Create a new chat owned by a user
export async function createChat(id: string, userId: string, title: string): Promise<DbChat> {
  await initDb();
  const now = Date.now();
  await db.execute({
    sql: `INSERT INTO chats (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
    args: [id, userId, title, now, now],
  });

  return { id, userId, title, createdAt: now, updatedAt: now, messageCount: 0 };
}

// 3. Get single chat by id (scoped to user) with its messages
export async function getChatById(
  id: string,
  userId: string
): Promise<{ chat: DbChat; messages: DbMessage[] } | null> {
  await initDb();
  const chatRes = await db.execute({
    sql: `SELECT id, user_id as userId, title, created_at as createdAt, updated_at as updatedAt
          FROM chats WHERE id = ? AND user_id = ?`,
    args: [id, userId],
  });

  if (chatRes.rows.length === 0) return null;

  const chatRow = chatRes.rows[0];
  const chat: DbChat = {
    id: String(chatRow.id),
    userId: chatRow.userId ? String(chatRow.userId) : null,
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

// Check if a chat exists and belongs to a given user
export async function chatBelongsToUser(id: string, userId: string): Promise<boolean> {
  await initDb();
  const res = await db.execute({
    sql: `SELECT 1 FROM chats WHERE id = ? AND user_id = ?`,
    args: [id, userId],
  });
  return res.rows.length > 0;
}

// 4. Delete chat by ID (scoped to user)
export async function deleteChat(id: string, userId: string): Promise<boolean> {
  await initDb();
  const owned = await chatBelongsToUser(id, userId);
  if (!owned) return false;

  await db.execute({
    sql: `DELETE FROM messages WHERE chat_id = ?`,
    args: [id],
  });
  const res = await db.execute({
    sql: `DELETE FROM chats WHERE id = ? AND user_id = ?`,
    args: [id, userId],
  });
  return res.rowsAffected > 0;
}

// 5. Update chat title (scoped to user)
export async function updateChatTitle(id: string, userId: string, title: string): Promise<boolean> {
  await initDb();
  const res = await db.execute({
    sql: `UPDATE chats SET title = ?, updated_at = ? WHERE id = ? AND user_id = ?`,
    args: [title, Date.now(), id, userId],
  });
  return res.rowsAffected > 0;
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
