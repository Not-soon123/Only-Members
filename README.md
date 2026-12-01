# Members Only Message Board

This is a small message-board project made for practice. People can create an account, log in, and post messages. Members can see who wrote each message and when it was posted. Admins can delete messages.

The website uses a red and white design inspired by online shopping websites.

## Technologies

- **Node.js** runs the JavaScript server.
- **Express** handles web pages and form submissions.
- **EJS** creates HTML pages using templates.
- **CSS** styles the pages.
- **PostgreSQL** stores users and messages.
- **bcrypt** securely hashes passwords before they are saved.
- **express-session** remembers who is logged in.
- **pg** lets the app communicate with PostgreSQL.

## What the app can do

- Create an account with a name, email, and password.
- Log in and log out.
- Post messages.
- Join the club using a passcode.
- Show message authors and dates to club members.
- Allow admins to delete messages.

## What you need

Install these before starting:

- Node.js and npm
- PostgreSQL

## Set up the database

Create a PostgreSQL database named `members_only`. Then run this SQL in that database:

```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  username VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  is_member BOOLEAN NOT NULL DEFAULT FALSE,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE messages (
  id SERIAL PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  text TEXT NOT NULL,
  author_id INTEGER NOT NULL REFERENCES users(id),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
```

The app expects these table and column names.

## Set up and run

1. Open a terminal in the project folder.
2. Install the project packages:

   ```sh
   npm install
   ```

3. Copy `.env.example` to `.env` if you do not already have a local `.env` file. Set `DB_USER`, `DB_PASSWORD`, and `DB_NAME` to match your PostgreSQL setup. Use a private random value for `SESSION_SECRET` and a private `CLUB_PASSCODE`.
4. Start the app:

   ```sh
   node app.js
   ```

5. Open [http://localhost:3002](http://localhost:3002) in your browser. The port can be changed with `PORT` in `.env`.

## Important limitations

- This is a learning project, not a finished production website.
- Keep `.env` private and out of Git. The repository ignores local environment files; use `.env.example` as the safe configuration template.
- Set a unique, strong `SESSION_SECRET` and `CLUB_PASSCODE` before deployment. Rotate any credentials that were previously committed to source control.
- Sessions use the default in-memory store. Sessions may be lost when the server restarts, and this store is not suitable for a public production app.
- There is no email verification, password reset, account profile editing, or rate limiting.
- The app has no configured automated tests yet. The `npm test` command is only a placeholder.
- You need a working local PostgreSQL server and the database tables above for the app to work.
