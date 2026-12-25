const express = require('express');
const mysql = require('mysql2/promise');

const app = express();
app.set('view engine', 'ejs');
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const dbConfig = {
  host: process.env.DB_HOST || 'blog-my-db',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || 'root',
  allowPublicKeyRetrieval: true,
};

const DB_NAME = process.env.DB_NAME || 'blog';

const pool = mysql.createPool({
  ...dbConfig,
  database: DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
});

const SEED_POSTS = [
  {
    title: 'Welcome to Docker Compose',
    content: 'This post was seeded automatically when the blog database initialized.',
  },
  {
    title: 'Image Layers vs Container Layers',
    content: 'Images are read-only stacks; containers add a thin read-write layer on top.',
  },
  {
    title: 'Why Volumes Matter',
    content: 'Named volumes like blog-db-vol keep your MySQL data safe even after containers are removed.',
  },
];

async function initDb() {
  const conn = await mysql.createConnection(dbConfig);
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);
  await conn.end();

  await pool.query(`
    CREATE TABLE IF NOT EXISTS posts (
      id INT AUTO_INCREMENT PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      content TEXT NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  const [[{ count }]] = await pool.query('SELECT COUNT(*) AS count FROM posts');
  if (count === 0) {
    for (const post of SEED_POSTS) {
      await pool.query('INSERT INTO posts (title, content) VALUES (?, ?)', [
        post.title,
        post.content,
      ]);
    }
    console.log(`Seeded ${SEED_POSTS.length} initial blog posts.`);
  }
}

// Frontend (EJS)
app.get('/', async (req, res) => {
  try {
    const [posts] = await pool.query('SELECT * FROM posts ORDER BY created_at DESC');
    res.render('index', { posts });
  } catch (err) {
    res.status(500).send(err.message);
  }
});

app.post('/web/posts', async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) return res.redirect('/');
  try {
    await pool.query('INSERT INTO posts (title, content) VALUES (?, ?)', [title, content]);
    res.redirect('/');
  } catch (err) {
    res.status(500).send(err.message);
  }
});

// Health & JSON API
app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (err) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

app.get('/posts', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM posts ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/posts', async (req, res) => {
  const { title, content } = req.body;
  if (!title || !content) {
    return res.status(400).json({ error: 'title and content are required' });
  }
  try {
    const [result] = await pool.query(
      'INSERT INTO posts (title, content) VALUES (?, ?)',
      [title, content]
    );
    res.status(201).json({ id: result.insertId, title, content });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

const PORT = process.env.PORT || 3000;

initDb()
  .then(() => {
    app.listen(PORT, () => console.log(`Express server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error('Failed to initialize DB:', err);
    process.exit(1);
  });
