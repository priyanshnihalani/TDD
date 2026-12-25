import express from 'express';

const app = express();
app.use(express.json());

app.get('/', (req, res) => {
    res.send(`
    <!DOCTYPE html>
    <html>
      <head><title>Signup</title></head>
      <body>
        <h2>Create an Account</h2>
        <form id="signup-form">
          <input id="email" type="email" placeholder="Email" /><br/><br/>
          <input id="password" type="password" placeholder="Password" /><br/><br/>
          <button id="submit-btn" type="button">Register</button>
        </form>

        <!-- Where error or success message will appear -->
        <p id="result"></p>

        <script>
          document.getElementById('submit-btn').addEventListener('click', async () => {
            const email = document.getElementById('email').value;
            const password = document.getElementById('password').value;

            const response = await fetch('/api/register', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ email, password })
            });

            const data = await response.json();
            document.getElementById('result').textContent = data.message;
          });
        </script>
      </body>
    </html>
  `);
});

app.post('/api/register', (req, res) => {
    const { password } = req.body;

    if (password.length < 8) {
        return res.status(400).json({
            success: false,
            message: 'Password must be at least 8 characters long',
        });
    }

    return res.status(201).json({
        success: true,
        message: 'Registration Successful!',
    });
});

export const server = app.listen(3000, () => {
    console.log('App running at http://localhost:3000');
});

export default app;