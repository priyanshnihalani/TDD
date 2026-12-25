import express from 'express';
import { registerUser } from './index.js';

// Simple in-memory storage
const inMemoryUserRepo = {
    users: [] as Array<{ id: string, email: string; password: string }>,
    save(user: { email: string; password: string }) {
        const newUser = { id: String(this.users.length + 1), ...user };
        this.users.push(newUser);
    },
    findByEmail(email: string) {
        return this.users.find((u) => u.email === email) || null;
    },
};

export const createApp = () => {
    const app = express();

    // Automatically parses incoming JSON
    app.use(express.json());

    // Our route
    app.post('/register', (req, res) => {
        const { email, password } = req.body;

        const result = registerUser(email, password, inMemoryUserRepo);

        if (!result.success) {
            return res.status(400).json(result);
        }

        return res.status(201).json(result);
    });

    return app;
};