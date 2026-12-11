require("dotenv").config();

const express = require("express");
const { Pool } = require("pg");
const bcrypt = require("bcrypt");
const session = require("express-session");

const app = express();

const PORT = Number(process.env.PORT || 3002);
const SESSION_SECRET = process.env.SESSION_SECRET;
const CLUB_PASSCODE = process.env.CLUB_PASSCODE;

if (!SESSION_SECRET || !CLUB_PASSCODE) {
  throw new Error("SESSION_SECRET and CLUB_PASSCODE must be set in the environment.");
}

//==============================
//  FormatedDate
//==============================
function formatDate(date) {
  return new Date(date).toLocaleDateString();
}

// ==========================
// PostgreSQL connection
// ==========================

const pool = new Pool({
  user: process.env.DB_USER || "postgres",
  host: process.env.DB_HOST || "localhost",
  database: process.env.DB_NAME || "members_only",
  password: process.env.DB_PASSWORD,
  port: Number(process.env.DB_PORT || 5432),
});

// ==========================
// Express configuration
// ==========================

app.set("view engine", "ejs");

app.use(express.static("public"));

app.use(express.urlencoded({ extended: false }));

app.use(
  session({
    secret: SESSION_SECRET,
    resave: false,
    saveUninitialized: false,

    cookie: {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 1000 * 60 * 60 * 24
    }
  })
);

// ==========================
// Authentication middleware
// ==========================

function requireLogin(req, res, next) {
  if (!req.session.userId) {
    return res.redirect("/log-in");
  }

  next();
}

// ==========================
// Member middleware
// ==========================

async function requireMember(req, res, next) {
  if (!req.session.userId) {
    return res.redirect("/log-in");
  }

  try {
    const result = await pool.query(
      "SELECT is_member FROM users WHERE id = $1",
      [req.session.userId]
    );

    const user = result.rows[0];

    if (!user || !user.is_member) {
      return res.redirect("/join-club");
    }

    next();

  } catch (error) {
    console.error(error);

    res.send("Something went wrong while checking membership.");
  }
}

//========================
//
//========================
async function requireAdmin(req, res, next) {
  if (!req.session.userId) {
    return res.redirect("/log-in");
  }

  try {
    const result = await pool.query(
      "SELECT is_admin FROM users WHERE id = $1",
      [req.session.userId]
    );

    const user = result.rows[0];

    if (!user || !user.is_admin) {
      return res.status(403).send("You must be an admin.");
    }

    next();

  } catch (error) {
    console.error(error);

    res.send("Something went wrong while checking admin status.");
  }
}

// ==========================
// Home page
// ==========================
app.get("/", async (req, res) => {
  let isLoggedIn = false;
  let isMember = false;
  let firstName = null;

  if (req.session.userId) {
    isLoggedIn = true;

    const result = await pool.query(
      `SELECT first_name, is_member
       FROM users
       WHERE id = $1`,
      [req.session.userId]
    );

    const user = result.rows[0];

    if (user) {
      firstName = user.first_name;
      isMember = user.is_member;
    }
  }

  res.render("index", {
    isLoggedIn,
    isMember,
    firstName
  });
});



// ==========================
// Sign-up page
// ==========================

app.get("/sign-up", (req, res) => {
  res.render("signup", {
    error: null,
    firstName: "",
    lastName: "",
    username: ""
  });
});

// ==========================
// Sign-up form
// ==========================

app.post("/sign-up", async (req, res) => {
  const firstName = (req.body.firstName || "").trim();
  const lastName = (req.body.lastName || "").trim();
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";
  const confirmPassword = req.body.confirmPassword || "";

  if (
    !firstName ||
    !lastName ||
    !username ||
    !password ||
    !confirmPassword
  ) {
    return res.render("signup", {
      error: "All fields are required.",
      firstName,
      lastName,
      username
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailRegex.test(username)) {
    return res.render("signup", {
      error: "Please enter a valid email address.",
      firstName,
      lastName,
      username
    });
  }

  if (password.length < 8) {
    return res.render("signup", {
      error: "Password must be at least 8 characters.",
      firstName,
      lastName,
      username
    });
  }

  if (password !== confirmPassword) {
    return res.render("signup", {
      error: "Passwords do not match.",
      firstName,
      lastName,
      username
    });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query(
      `INSERT INTO users
       (first_name, last_name, username, password)
       VALUES ($1, $2, $3, $4)`,
      [firstName, lastName, username, hashedPassword]
    );
    
    const result = await pool.query(
      "SELECT * FROM users WHERE username = $1",
      [username]
    );

    const user = result.rows[0];

      
    req.session.userId = user.id;

    res.redirect("/messages");

  } catch (error) {

    if (error.code === "23505") {
      return res.status(409).render("signup", {
        error: "Username is already registered.",
        firstName,
        lastName,
        username
      });
    }

    console.error(error);
    return res.status(500).render("signup", {
      error: "Something went wrong while creating your account.",
      firstName,
      lastName,
      username
    });
  }
});

// ==========================
// Login page
// ==========================

app.get("/log-in", (req, res) => {
  res.render("login", {
    error: null,
    username: ""
  });
});

// ==========================
// Login form
// ==========================

app.post("/log-in", async (req, res) => {
  const username = (req.body.username || "").trim();
  const password = req.body.password || "";

  try {
    const result = await pool.query(
      "SELECT * FROM users WHERE username = $1",
      [username]
    );

    const user = result.rows[0];

    if (!user) {
      return res.render("login", {
      error: "Invalid username or password.",
      username
     });
    }
    const passwordMatches = await bcrypt.compare(
      password,
      user.password
    );

      if (!passwordMatches) {
        return res.render("login", {
        error: "Invalid username or password.",
        username
       });
      }
       req.session.userId = user.id;

       res.redirect("/messages");

  } catch (error) {
    console.error(error);

    return res.status(500).render("login", {
      error: "Something went wrong while logging in.",
      username
    });
  }
});


//==========================
//    join-club page
//==========================

app.get("/join-club", requireLogin, (req, res) => {
  res.render("join-club", {
    error: null
  });
});

//===============================
//Post Request for the join-club
//===============================


app.post("/join-club", requireLogin, async (req, res) => {
  const passcode = (req.body.passcode || "").trim();

  try {
    // Check whether the user is already a member
    const userResult = await pool.query(
      "SELECT is_member FROM users WHERE id = $1",
      [req.session.userId]
    );

    if (userResult.rows.length === 0) {
      return res.redirect("/log-in");
    }

    if (userResult.rows[0].is_member) {
      return res.redirect("/messages");
    }

    // Check whether the passcode is correct
    if (passcode !== CLUB_PASSCODE) {
      return res.render("join-club", {
        error: "Incorrect passcode. Please try again."
      });
    }

    // Make the user a member
    await pool.query(
      "UPDATE users SET is_member = TRUE WHERE id = $1",
      [req.session.userId]
    );

    res.redirect("/messages");

  } catch (error) {
    console.error(error);

    res.render("join-club", {
      error: "Something went wrong. Please try again."
    });
  }
});


//====================
//   MessageForm
//====================
app.get("/create-message", requireLogin, (req, res) => {
  res.render("create-message", {
    error: null
  });
});

//========================
//   Post Create-Messages
//========================
app.post("/create-message", requireLogin, async (req, res) => {
  const title = (req.body.title || "").trim();
  const text = (req.body.text || "").trim();


 if (!title || !text) {
    return res.render("create-message", {
      error: "Title and message are required.",
      title,
      text
    });
  }

  if (title.length > 255) {
    return res.render("create-message", {
      error: "Title must be 255 characters or less.",
      title,
      text
    });
  }

  try {
    await pool.query(
      `INSERT INTO messages (title, text, author_id)
       VALUES ($1, $2, $3)`,
      [title, text, req.session.userId]
    );

     res.redirect("/messages");
  } catch (error) {
    console.error(error);

    res.send("Something went wrong while creating the message.");
  }
});

//===========================
//
//===========================
app.get("/messages", async (req, res) => {
  let isLoggedIn = false;
  let isMember = false;
  let isAdmin = false;

  try {
    // Check if someone is logged in
    if (req.session.userId) {
      isLoggedIn = true;

      const userResult = await pool.query(
        `SELECT is_member, is_admin
         FROM users
         WHERE id = $1`,
        [req.session.userId]
      );

      const user = userResult.rows[0];

      if (user) {
        isMember = user.is_member;
        isAdmin = user.is_admin;
      }
    }

    // Get all messages and their authors
    const result = await pool.query(`
      SELECT
        messages.id,
        messages.title,
        messages.text,
        messages.created_at,
        users.first_name,
        users.last_name
      FROM messages
      JOIN users
      ON messages.author_id = users.id
      ORDER BY messages.created_at DESC
    `);

    // Format the date
    const messages = result.rows.map(message => ({
      ...message,
      formattedDate: formatDate(message.created_at)
    }));

    res.render("messages", {
      messages,
      isLoggedIn,
      isMember,
      isAdmin
    });

  } catch (error) {
    console.error(error);

    res.send("Something went wrong while loading the messages.");
  }
});
//=====================
//
//=====================
app.post("/messages/:id/delete", requireAdmin, async (req, res) => {
    const messageId = req.params.id;

    try {
      await pool.query(
        "DELETE FROM messages WHERE id = $1",
        [messageId]
      );

      res.redirect("/messages");

    } catch (error) {
      console.error(error);

      res.send("Something went wrong while deleting the message.");
    }
  }
);
//==========================
//
//==========================
app.post("/log-out", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.send("Could not log out.");
    }

    res.redirect("/messages");
  });
});

//========================
//
//========================
app.get("/admin-area", requireAdmin, (req, res) => {
  res.send("Welcome, admin!");
});

// ==========================
// Test protected route
// ==========================

app.get("/protected", requireLogin, (req, res) => {
  res.send("You are logged in!");
});

// ==========================
// Test member-only route
// ==========================

app.get("/member-area", requireMember, (req, res) => {
  res.send("Welcome, member!");
});

//=========================
// 404Page
//=========================
app.use((req, res) => {
  res.status(404).render("404");
});

//=================
//
//=================
app.use((err, req, res, next) => {
  console.error(err);

  res.status(500).send("Something went wrong.");
});

// ==========================
// Start server
// ==========================

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
