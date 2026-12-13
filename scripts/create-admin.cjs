require("dotenv").config();

const readline = require("readline/promises");
const bcrypt = require("bcryptjs");
const { Pool } = require("pg");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function main() {
  try {
    console.log("=== PEMBUATAN AKUN ADMINISTRATOR ===");

    const username = await rl.question("Username admin: ");
    const namaLengkap = await rl.question("Nama lengkap: ");
    const password = await rl.question("Password admin: ");

    if (!username.trim() || !namaLengkap.trim() || !password) {
      throw new Error("Semua kolom wajib diisi.");
    }

    if (password.length < 8) {
      throw new Error("Password minimal harus 8 karakter.");
    }

    const passwordHash = await bcrypt.hash(password, 12);

    await pool.query(
      `INSERT INTO users (
        username,
        password_hash,
        nama_lengkap,
        jabatan,
        role,
        created_at,
        updated_at
      )
      VALUES ($1, $2, $3, $4, 'ADMIN', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (username)
      DO UPDATE SET
        password_hash = EXCLUDED.password_hash,
        nama_lengkap = EXCLUDED.nama_lengkap,
        jabatan = EXCLUDED.jabatan,
        role = 'ADMIN',
        updated_at = CURRENT_TIMESTAMP`,
      [
        username.trim(),
        passwordHash,
        namaLengkap.trim(),
        "Administrator",
      ]
    );

    console.log("\nAkun administrator berhasil dibuat!");
    console.log("Username:", username);
  } catch (error) {
    console.error("\nGagal membuat akun:", error.message);
  } finally {
    await pool.end();
    rl.close();
  }
}

main();