const bcrypt = require("bcrypt");

async function test() {
  const password = "hello123";

  const hash = await bcrypt.hash(password, 10);

  console.log("Password:", password);
  console.log("Hash:", hash);
}

test();