// db.js
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.join(__dirname, 'kos.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  // ============================================
  // 1. BUAT TABEL UTAMA
  // ============================================
  
  // users: admin, penghuni, keuangan
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT NOT NULL,       -- 'admin', 'penghuni', 'keuangan'
      name TEXT NOT NULL,
      active INTEGER DEFAULT 1
    )
  `);

  // rooms
  db.run(`
    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      nama TEXT NOT NULL,
      harga_per_bulan INTEGER NOT NULL,
      fasilitas TEXT,
      kapasitas INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'tersedia'  -- 'tersedia' | 'terisi'
    )
  `);

  // bookings
  db.run(`
    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      room_id INTEGER NOT NULL,
      bulan INTEGER NOT NULL,
      total_nominal INTEGER NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      approved_at TEXT,
      end_date TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (room_id) REFERENCES rooms(id)
    )
  `);

  // payments
  db.run(`
    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      nominal INTEGER NOT NULL,
      bukti_text TEXT,
      no_telp TEXT,
      ktp_path TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id)
    )
  `);

  // ============================================
  // 2. PERBAIKI TABEL operational_costs
  // ============================================
  
  // Cek apakah tabel operational_costs sudah ada
  db.get("SELECT name FROM sqlite_master WHERE type='table' AND name='operational_costs'", (err, row) => {
    if (err) {
      console.error('Error checking table:', err);
      return;
    }
    
    if (row) {
      // Tabel sudah ada, cek struktur
      db.all("PRAGMA table_info(operational_costs)", (err, columns) => {
        if (err) {
          console.error('Error checking table structure:', err);
          return;
        }
        
        const columnNames = columns.map(col => col.name);
        console.log('Current operational_costs columns:', columnNames);
        
        // Jika ada kolom 'tahun', 'bulan', dll (struktur lama)
        if (columnNames.includes('tahun') || columnNames.includes('bulan')) {
          console.log('Detected old operational_costs structure. Need to migrate...');
          
          // OPTION A: Rename table lama dan buat baru
          db.run("ALTER TABLE operational_costs RENAME TO operational_costs_old");
          console.log('Renamed old table to operational_costs_old');
        }
        
        // Buat tabel baru
        db.run(`
          CREATE TABLE IF NOT EXISTS operational_costs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            jenis_biaya TEXT NOT NULL,
            nominal INTEGER NOT NULL,
            keterangan TEXT,
            bukti_path TEXT,
            created_by INTEGER,
            created_at TEXT NOT NULL,
            FOREIGN KEY (created_by) REFERENCES users(id)
          )
        `, (err) => {
          if (err) {
            console.error('Error creating operational_costs table:', err);
          } else {
            console.log('Created operational_costs table with new structure');
          }
        });
      });
    } else {
      // Tabel belum ada, buat baru
      db.run(`
        CREATE TABLE IF NOT EXISTS operational_costs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          jenis_biaya TEXT NOT NULL,
          nominal INTEGER NOT NULL,
          keterangan TEXT,
          bukti_path TEXT,
          created_by INTEGER,
          created_at TEXT NOT NULL,
          FOREIGN KEY (created_by) REFERENCES users(id)
        )
      `, (err) => {
        if (err) {
          console.error('Error creating operational_costs table:', err);
        } else {
          console.log('Created operational_costs table');
        }
      });
    }
  });

  // complaints
  db.run(`
    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      booking_id INTEGER,
      judul TEXT NOT NULL,
      pesan TEXT NOT NULL,
      admin_reply TEXT DEFAULT '',
      replied_at TEXT,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (booking_id) REFERENCES bookings(id)
    )
  `);

  // takeovers
  db.run(`
    CREATE TABLE IF NOT EXISTS takeovers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      old_user_id INTEGER NOT NULL,
      new_name TEXT NOT NULL,
      new_username TEXT NOT NULL,
      new_password TEXT NOT NULL,
      new_no_telp TEXT NOT NULL,
      new_ktp_path TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id)
    )
  `);

  // penalties
  db.run(`
    CREATE TABLE IF NOT EXISTS penalties (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      booking_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      jumlah_denda INTEGER NOT NULL,
      hari_telat INTEGER NOT NULL,
      bukti_transfer_path TEXT,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      paid_at TEXT,
      extend_month INTEGER DEFAULT 0,
      FOREIGN KEY (booking_id) REFERENCES bookings(id),
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  // Tambahkan kolom deskripsi_kerusakan jika belum ada
  db.all("PRAGMA table_info(penalties)", (err, columns) => {
    if (err) {
      console.error('Error checking penalties structure:', err);
      return;
    }
    const hasDeskripsi = columns.some(col => col.name === 'deskripsi_kerusakan');
    if (!hasDeskripsi) {
      db.run(`ALTER TABLE penalties ADD COLUMN deskripsi_kerusakan TEXT`, (alterErr) => {
        if (alterErr) {
          console.error('Error adding deskripsi_kerusakan column:', alterErr);
        } else {
          console.log('Added deskripsi_kerusakan column to penalties');
        }
      });
    }
  });

  // ============================================
  // 3. SEED DATA
  // ============================================
  
  // Tunggu sebentar untuk memastikan tabel sudah dibuat
  setTimeout(() => {
    // Seed user admin & keuangan
    db.run(
      `INSERT OR IGNORE INTO users (id, username, password, role, name)
       VALUES (1, 'admin', 'admin123', 'admin', 'Admin Kos')`
    );

    db.run(
      `INSERT OR IGNORE INTO users (id, username, password, role, name)
       VALUES (2, 'keuangan', 'keuangan', 'keuangan', 'Bagian Keuangan')`
    );
    
    console.log('Database initialization complete');
  }, 1000);
});

module.exports = db;
