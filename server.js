// server.js
const express = require('express');
const path = require('path');
const session = require('express-session');
const multer = require('multer');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const { run, all, get } = require('./db-helpers');

const app = express();
const PORT = 3000;

const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    // ganti spasi biar aman
    const safeOriginalName = file.originalname.replace(/\s+/g, '_');
    cb(null, `${timestamp}_${safeOriginalName}`);
  }
});

const upload = multer({ storage });
const uploadPayment = upload.fields([
  { name: 'bukti', maxCount: 1 },
  { name: 'ktp', maxCount: 1 }
]);

const uploadExtend = upload.fields([
  { name: 'bukti', maxCount: 1 },
  { name: 'ktp', maxCount: 1 } // OPTIONAL
]);

const uploadTakeOver = upload.single('ktp_baru');

// Di bagian deklarasi multer (setelah storage yang sudah ada)
const storageFotoKamar = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(UPLOAD_DIR, 'rooms');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const safeName = file.originalname.replace(/\s+/g, '_');
    cb(null, `room_${timestamp}_${safeName}`);
  }
});

const uploadFotoKamar = multer({ 
  storage: storageFotoKamar,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: function (req, file, cb) {
    const allowedTypes = /jpeg|jpg|png|gif|webp/;
    const mimetype = allowedTypes.test(file.mimetype);
    const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
    
    if (mimetype && extname) {
      return cb(null, true);
    }
    cb(new Error('Hanya file gambar yang diizinkan (JPG, PNG, GIF, WebP)'));
  }
});

// ---------- MIDDLEWARE ----------
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use((req, res, next) => {
  console.log(req.method, req.url);
  next();
});

app.use(express.static(path.join(__dirname, 'public')));

app.use(
  session({
    secret: 'rahasia-sistem-kos',
    resave: false,
    saveUninitialized: false
  })
);

function getCurrentUser(req) {
  return req.session.user || null;
}

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ message: 'Harus login' });
  }
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    const user = getCurrentUser(req);
    if (!user || user.role !== role) {
      return res.status(403).json({ message: 'Tidak punya akses' });
    }
    next();
  };
}

// ---------- AUTH ----------
app.get('/api/auth/me', (req, res) => {
  res.json(getCurrentUser(req));
});

// login
app.post('/api/auth/login', async (req, res) => {
  const { username, password } = req.body;
  try {
    const user = await get(
      `
      SELECT id, username, password, role, name
      FROM users
      WHERE username = ? AND active = 1
      `,
      [username]
    );

    if (!user || user.password !== password) {
      return res.status(400).json({ message: 'Username atau password salah' });
    }

    // jangan kirim password ke frontend
    delete user.password;
    req.session.user = user;
    res.json(user);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error login' });
  }
});

// logout
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.json({ message: 'Logged out' });
  });
});

// ---------- REGISTER ----------
app.post('/api/auth/register', async (req, res) => {
  const { name, username, password } = req.body;

  if (!name || !username || !password) {
    return res.status(400).json({ message: 'Data tidak lengkap' });
  }

  try {
    // cek username sudah dipakai atau belum
    const existing = await get(
      'SELECT id FROM users WHERE username = ?',
      [username]
    );

    if (existing) {
      return res.status(400).json({ message: 'Username sudah digunakan' });
    }

    // simpan user baru
    await run(
      `
      INSERT INTO users (name, username, password, role, active)
      VALUES (?, ?, ?, 'penghuni', 1)
      `,
      [name, username, password]
    );

    res.json({ message: 'Registrasi berhasil, silakan login' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error register' });
  }
});

// ---------- PUBLIC: INFO KAMAR ----------
app.get('/api/public/rooms', async (req, res) => {
  try {
    const rooms = await all('SELECT * FROM rooms', []);
    res.json(rooms);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error get rooms' });
  }
});

// ---------- ADMIN: KAMAR ----------
// list semua kamar
app.get('/api/admin/rooms', requireLogin, requireRole('admin'), async (req, res) => {
  try {
    const rooms = await all(
      `
      SELECT
        r.*,
        cb.approved_at AS current_approved_at,
        cb.end_date    AS current_end_date
      FROM rooms r
      LEFT JOIN (
        SELECT b.room_id,
               b.approved_at,
               b.end_date
        FROM bookings b
        WHERE b.status = 'disetujui'
          AND b.approved_at = (
            SELECT MAX(approved_at)
            FROM bookings
            WHERE room_id = b.room_id
              AND status = 'disetujui'
          )
      ) cb ON cb.room_id = r.id
      ORDER BY r.id
      `,
      []
    );

    res.json(rooms);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error get rooms' });
  }
});

//route admin tombol perbaikan pembayaran 
app.get(
  '/api/admin/payments',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    try {
      const rows = await all(
        `SELECT
          p.id,
          p.nominal,
          p.status,
          p.bukti_text AS bukti_transfer_path,
          p.ktp_path,
          p.no_telp,
          p.payment_type,
          p.extend_month,
          u.name AS nama_penghuni,
          r.nama AS nama_kamar,
          p.created_at
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        ORDER BY p.created_at DESC`
      );
      
      res.json(rows);
    } catch (err) {
      console.error('ADMIN PAYMENTS ERROR:', err.message);
      res.status(500).json({ 
        message: 'Error mengambil data pembayaran'
      });
    }
  }
);

// ---------- ADMIN: REJECT PEMBAYARAN ----------
app.post(
  '/api/admin/payments/:id/reject',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    const paymentId = Number(req.params.id);
    const { note } = req.body;

    if (!note) {
      return res.status(400).json({ 
        message: 'Catatan wajib diisi untuk perbaikan' 
      });
    }

    try {
      // Cek apakah payment ada dan statusnya pending
      const payment = await get(
        'SELECT * FROM payments WHERE id = ?',
        [paymentId]
      );

      if (!payment) {
        return res.status(404).json({ 
          message: 'Pembayaran tidak ditemukan' 
        });
      }

      if (payment.status !== 'pending' && payment.status !== 'menunggu_acc') {
        return res.status(400).json({ 
          message: 'Hanya pembayaran dengan status pending yang bisa ditolak' 
        });
      }

      // Update status menjadi perlu_perbaikan
      const result = await run(
        `UPDATE payments 
         SET status = 'perlu_perbaikan', 
             admin_note = ? 
         WHERE id = ?`,
        [note, paymentId]
      );

      if (result.changes === 0) {
        return res.status(400).json({ 
          message: 'Gagal update status pembayaran' 
        });
      }

      res.json({ 
        success: true,
        message: 'Pembayaran ditandai perlu perbaikan' 
      });

    } catch (err) {
      console.error('REJECT PAYMENT ERROR:', err);
      res.status(500).json({ 
        message: 'Gagal menandai perbaikan',
        error: err.message 
      });
    }
  }
);

// tambah kamar
app.post('/api/admin/rooms', requireLogin, requireRole('admin'), async (req, res) => {
  const { nama, harga_per_bulan, fasilitas, kapasitas } = req.body;
  if (!nama || !harga_per_bulan || !kapasitas) {
    return res.status(400).json({ message: 'Nama, harga, kapasitas wajib diisi' });
  }

  try {
    const result = await run(
      'INSERT INTO rooms (nama, harga_per_bulan, fasilitas, kapasitas, status) VALUES (?, ?, ?, ?, ?)',
      [nama, Number(harga_per_bulan), fasilitas || '', Number(kapasitas), 'tersedia']
    );
    const room = await get('SELECT * FROM rooms WHERE id = ?', [result.lastID]);
    res.status(201).json(room);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error tambah kamar' });
  }
});

// edit kamar
app.put('/api/admin/rooms/:id', requireLogin, requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);
  const { nama, harga_per_bulan, fasilitas, kapasitas, status } = req.body;

  try {
    await run(
      'UPDATE rooms SET nama=?, harga_per_bulan=?, fasilitas=?, kapasitas=?, status=? WHERE id=?',
      [nama, Number(harga_per_bulan), fasilitas, Number(kapasitas), status, id]
    );
    const room = await get('SELECT * FROM rooms WHERE id=?', [id]);
    res.json(room);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error update kamar' });
  }
});

// DELETE hapus kamar
app.delete('/api/admin/rooms/:id', requireLogin, requireRole('admin'), async (req, res) => {
  const id = Number(req.params.id);

  try {
    await run('DELETE FROM rooms WHERE id = ?', [id]);
    res.json({ message: 'Kamar dihapus' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error hapus kamar' });
  }
});

// ---------- ADMIN: PEMBAYARAN ----------
app.get(
  '/api/admin/payments',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    try {
      const rows = await all(
        `SELECT
          p.id,
          p.nominal,
          p.status,
          p.bukti_text,
          p.ktp_path,
          p.no_telp,
          p.payment_type,
          p.extend_month,
          u.name AS nama_penghuni,
          r.nama AS nama_kamar,
          p.created_at
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        ORDER BY p.created_at DESC`
      );

      // Format response untuk frontend
      const formattedRows = rows.map(payment => ({
        id: payment.id,
        nominal: payment.nominal,
        status: payment.status,
        bukti_transfer_path: payment.bukti_text, // alias untuk frontend
        ktp_path: payment.ktp_path,
        no_telp: payment.no_telp,
        payment_type: payment.payment_type || 'sewa',
        extend_month: payment.extend_month || 0,
        nama_penghuni: payment.nama_penghuni,
        nama_kamar: payment.nama_kamar,
        created_at: payment.created_at
      }));
      
      res.json(formattedRows);
    } catch (err) {
      console.error('ADMIN PAYMENTS ERROR:', err.message);
      res.status(500).json({ 
        message: 'Error mengambil data pembayaran',
        details: err.message 
      });
    }
  }
);

// Endpoint untuk debugging - cek struktur tabel
app.get(
  '/api/debug/payments-structure',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    try {
      const structure = await all(
        `PRAGMA table_info(payments)`
      );
      
      // Cek apakah kolom no_telp ada
      const hasNoTelp = structure.some(col => col.name === 'no_telp');
      const hasBuktiText = structure.some(col => col.name === 'bukti_text');
      
      // Cek sample data
      const sampleData = await all(
        `SELECT * FROM payments LIMIT 5`
      );
      
      res.json({
        structure,
        hasNoTelp,
        hasBuktiText,
        sampleData
      });
    } catch (err) {
      console.error('DEBUG ERROR:', err);
      res.status(500).json({ error: err.message });
    }
  }
);

// ---------- ADMIN: TAKE OVER LIST ----------
app.get(
  '/api/admin/takeovers',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    try {
      const rows = await all(`
        SELECT
          t.id,
          t.booking_id,
          u.name AS old_name,
          t.new_name,
          t.new_username,
          t.new_password,
          t.new_no_telp,
          t.new_ktp_path,
          t.status,
          t.created_at
        FROM takeovers t
        JOIN users u ON u.id = t.old_user_id
        ORDER BY t.created_at DESC
      `);

      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal ambil data take over' });
    }
  }
);

// ---------- ADMIN: APPROVE TAKE OVER ----------
app.post(
  '/api/admin/takeovers/:id/approve',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    const takeoverId = Number(req.params.id);

    try {
      const takeover = await get(`
        SELECT * FROM takeovers
        WHERE id = ? AND status = 'pending'
      `, [takeoverId]);

      if (!takeover) {
        return res.status(404).json({ message: 'Take over tidak ditemukan' });
      }

      // 1. buat user baru
      const userResult = await run(`
        INSERT INTO users (name, username, password, role)
        VALUES (?, ?, ?, 'penghuni')
      `, [
        takeover.new_name,
        takeover.new_username,
        takeover.new_password
      ]);

      const newUserId = userResult.lastID;

      // 2. pindahkan booking ke user baru
      await run(`
        UPDATE bookings
        SET user_id = ?, status = 'disetujui'
        WHERE id = ?
      `, [newUserId, takeover.booking_id]);

      // 3. nonaktifkan user lama (soft delete)
      await run(`
        UPDATE users SET active = 0
        WHERE id = ?
      `, [takeover.old_user_id]);

      // 4. update status takeover
      await run(`
        UPDATE takeovers
        SET status = 'selesai'
        WHERE id = ?
      `, [takeoverId]);

      res.json({ message: 'Take over berhasil di-ACC' });

    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal ACC take over' });
    }
  }
);

// ---------- ADMIN: LIHAT KOMPLAIN ----------
app.get(
  '/api/admin/complaints',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    try {
      const rows = await all(`
        SELECT
          c.id,
          u.name AS nama_penghuni,
          r.nama AS nama_kamar,
          c.judul,
          c.pesan,
          c.status,
          c.created_at
        FROM complaints c
        JOIN users u ON u.id = c.user_id
        LEFT JOIN bookings b ON b.id = c.booking_id
        LEFT JOIN rooms r ON r.id = b.room_id
        ORDER BY c.created_at DESC
      `);

      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal ambil komplain' });
    }
  }
);

app.post(
  '/api/admin/complaints/:id/resolve',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    try {
      await run(
        `UPDATE complaints SET status='selesai' WHERE id=?`,
        [req.params.id]
      );
      res.json({ message: 'Komplain diselesaikan' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal update komplain' });
    }
  }
);

// ---------- ADMIN: BALAS KOMPLAIN ----------
app.post(
  '/api/admin/complaints/:id/reply',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    const { reply } = req.body;

    if (!reply) {
      return res.status(400).json({ message: 'Balasan tidak boleh kosong' });
    }

    try {
      await run(
        `
        UPDATE complaints
        SET admin_reply = ?, 
            replied_at = ?, 
            status = 'diproses'
        WHERE id = ?
        `,
        [reply, new Date().toISOString(), req.params.id]
      );

      res.json({ message: 'Balasan berhasil dikirim' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal mengirim balasan' });
    }
  }
);

app.post(
  '/api/admin/takeovers/:id/reject',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    const takeoverId = Number(req.params.id);
    const { note } = req.body;

    if (!note) {
      return res.status(400).json({ message: 'Catatan wajib diisi' });
    }

    try {
      const result = await run(
        `
        UPDATE takeovers
        SET status = 'perlu_perbaikan',
            admin_note = ?
        WHERE id = ?
          AND status = 'pending'
        `,
        [note, takeoverId]
      );

      if (result.changes === 0) {
        return res.status(400).json({
          message: 'Take over tidak valid atau status tidak bisa diubah'
        });
      }

      res.json({ message: 'Take over ditandai perlu perbaikan' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'DB error' });
    }
  }
);

// ---------- ADMIN: TAMBAH KAMAR DENGAN FOTO ----------
app.post(
  '/api/admin/rooms-with-photo', 
  requireLogin, 
  requireRole('admin'),
  uploadFotoKamar.single('foto'),
  async (req, res) => {
    const { nama, harga_per_bulan, fasilitas, kapasitas, deskripsi } = req.body;
    
    if (!nama || !harga_per_bulan || !kapasitas) {
      return res.status(400).json({ 
        message: 'Nama, harga, dan kapasitas wajib diisi' 
      });
    }

    try {
      let foto_path = null;
      if (req.file) {
        foto_path = `/uploads/rooms/${req.file.filename}`;
      }

      const result = await run(
        `
        INSERT INTO rooms 
          (nama, harga_per_bulan, fasilitas, kapasitas, foto_path, deskripsi, status) 
        VALUES (?, ?, ?, ?, ?, ?, 'tersedia')
        `,
        [
          nama, 
          Number(harga_per_bulan), 
          fasilitas || '', 
          Number(kapasitas),
          foto_path,
          deskripsi || ''
        ]
      );

      const room = await get('SELECT * FROM rooms WHERE id = ?', [result.lastID]);
      res.status(201).json(room);
      
    } catch (err) {
      console.error('Error tambah kamar dengan foto:', err);
      
      // Hapus file jika ada error
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      res.status(500).json({ message: 'Error tambah kamar' });
    }
  }
);

// ---------- ADMIN: UPDATE KAMAR DENGAN FOTO ----------
app.put(
  '/api/admin/rooms/:id/with-photo',
  requireLogin,
  requireRole('admin'),
  uploadFotoKamar.single('foto'),
  async (req, res) => {
    const id = Number(req.params.id);
    const { nama, harga_per_bulan, fasilitas, kapasitas, status, deskripsi } = req.body;

    try {
      // Ambil data kamar lama
      const oldRoom = await get('SELECT * FROM rooms WHERE id = ?', [id]);
      if (!oldRoom) {
        return res.status(404).json({ message: 'Kamar tidak ditemukan' });
      }

      let foto_path = oldRoom.foto_path;
      
      // Jika ada file baru, hapus file lama dan update path baru
      if (req.file) {
        // Hapus file lama jika ada
        if (oldRoom.foto_path) {
          const oldFilePath = path.join(__dirname, oldRoom.foto_path.replace(/^\//, ''));
          if (fs.existsSync(oldFilePath)) {
            fs.unlinkSync(oldFilePath);
          }
        }
        foto_path = `/uploads/rooms/${req.file.filename}`;
      }

      await run(
        `
        UPDATE rooms 
        SET nama = ?, 
            harga_per_bulan = ?, 
            fasilitas = ?, 
            kapasitas = ?, 
            foto_path = ?, 
            deskripsi = ?,
            status = ?
        WHERE id = ?
        `,
        [
          nama || oldRoom.nama,
          Number(harga_per_bulan) || oldRoom.harga_per_bulan,
          fasilitas !== undefined ? fasilitas : oldRoom.fasilitas,
          Number(kapasitas) || oldRoom.kapasitas,
          foto_path,
          deskripsi !== undefined ? deskripsi : oldRoom.deskripsi,
          status || oldRoom.status,
          id
        ]
      );

      const updatedRoom = await get('SELECT * FROM rooms WHERE id = ?', [id]);
      res.json(updatedRoom);
      
    } catch (err) {
      console.error('Error update kamar dengan foto:', err);
      
      // Hapus file baru jika ada error
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      
      res.status(500).json({ message: 'Error update kamar' });
    }
  }
);

// ---------- ADMIN: HAPUS FOTO KAMAR ----------
app.delete(
  '/api/admin/rooms/:id/foto',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    const id = Number(req.params.id);

    try {
      const room = await get('SELECT * FROM rooms WHERE id = ?', [id]);
      if (!room) {
        return res.status(404).json({ message: 'Kamar tidak ditemukan' });
      }

      if (!room.foto_path) {
        return res.status(400).json({ message: 'Tidak ada foto untuk dihapus' });
      }

      // Hapus file dari sistem
      const filePath = path.join(__dirname, room.foto_path.replace(/^\//, ''));
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }

      // Update database
      await run(
        'UPDATE rooms SET foto_path = NULL WHERE id = ?',
        [id]
      );

      res.json({ message: 'Foto kamar berhasil dihapus' });
      
    } catch (err) {
      console.error('Error hapus foto kamar:', err);
      res.status(500).json({ message: 'Error hapus foto' });
    }
  }
);

// ---------- UPDATE: GET PUBLIC ROOMS (TAMPILKAN FOTO) ----------
app.get('/api/public/rooms', async (req, res) => {
  try {
    const rooms = await all(`
      SELECT 
        id, 
        nama, 
        harga_per_bulan, 
        kapasitas, 
        fasilitas, 
        foto_path,
        deskripsi,
        status
      FROM rooms 
      WHERE status != 'dihapus'
      ORDER BY 
        CASE status 
          WHEN 'tersedia' THEN 1 
          WHEN 'terisi' THEN 2 
          ELSE 3 
        END,
        nama
    `, []);
    res.json(rooms);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error get rooms' });
  }
});

// ---------- UPDATE: GET ADMIN ROOMS (TAMPILKAN FOTO) ----------
app.get('/api/admin/rooms', requireLogin, requireRole('admin'), async (req, res) => {
  try {
    const rooms = await all(
      `
      SELECT
        r.*,
        cb.approved_at AS current_approved_at,
        cb.end_date    AS current_end_date
      FROM rooms r
      LEFT JOIN (
        SELECT b.room_id,
               b.approved_at,
               b.end_date
        FROM bookings b
        WHERE b.status = 'disetujui'
          AND b.approved_at = (
            SELECT MAX(approved_at)
            FROM bookings
            WHERE room_id = b.room_id
              AND status = 'disetujui'
          )
      ) cb ON cb.room_id = r.id
      WHERE r.status != 'dihapus'
      ORDER BY r.id
      `,
      []
    );

    res.json(rooms);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error get rooms' });
  }
});

// ---------- GET FOTO KAMAR SPECIFIC ----------
app.get('/api/rooms/:id/foto', async (req, res) => {
  try {
    const roomId = Number(req.params.id);
    const room = await get('SELECT foto_path FROM rooms WHERE id = ?', [roomId]);
    
    if (!room || !room.foto_path) {
      // Return default image jika tidak ada foto
      return res.redirect('/images/default-room.jpg');
    }
    
    res.redirect(room.foto_path);
  } catch (err) {
    console.error('Error get room photo:', err);
    res.status(500).json({ message: 'Error get photo' });
  }
});

// ---------- TENANT: LIHAT PEMBAYARAN PERLU PERBAIKAN ----------
app.get(
  '/api/tenant/payments/revision',
  requireLogin,
  requireRole('penghuni'),
  async (req, res) => {
    const user = getCurrentUser(req);

    try {
      const rows = await all(
        `
        SELECT
          p.id,
          p.admin_note,
          p.status,
          p.bukti_text,
          p.ktp_path
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        WHERE b.user_id = ?
          AND p.status = 'perlu_perbaikan'
        ORDER BY p.created_at DESC
        `,
        [user.id]
      );

      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal ambil data perbaikan' });
    }
  }
);

// ---------- TENANT: HISTORI PEMBAYARAN GABUNGAN (SEWA + DENDA) ----------
app.get(
  '/api/tenant/payments/history',
  requireLogin,
  requireRole('penghuni'),
  async (req, res) => {
    const userId = req.session.user.id;

    try {
      const rows = await all(`
        -- SEWA & PERPANJANGAN
        SELECT
          p.id,
          'sewa' AS jenis,
          r.nama AS kamar,
          p.nominal AS jumlah,
          p.status,
          p.created_at AS tanggal
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        JOIN rooms r ON r.id = b.room_id
        WHERE b.user_id = ?

        UNION ALL

        -- DENDA KERUSAKAN
        SELECT
          d.id,
          'denda' AS jenis,
          r.nama AS kamar,
          d.jumlah_denda AS jumlah,
          d.status,
          d.created_at AS tanggal
        FROM penalties d
        JOIN bookings b ON b.id = d.booking_id
        JOIN rooms r ON r.id = b.room_id
        WHERE d.user_id = ?

        ORDER BY tanggal DESC
      `, [userId, userId]);

      res.json(rows);
    } catch (err) {
      console.error('HISTORY ERROR:', err);
      res.status(500).json({
        message: 'Gagal mengambil histori pembayaran'
      });
    }
  }
);



// ---------- TENANT: UPLOAD ULANG PEMBAYARAN ----------
app.post(
  '/api/tenant/payments/:id/reupload',
  requireLogin,
  requireRole('penghuni'),
  uploadPayment, // fields: ktp + bukti
  async (req, res) => {
    const user = getCurrentUser(req);
    const paymentId = Number(req.params.id);

    try {
      // pastikan payment milik user & status perlu_perbaikan
      const payment = await get(
        `
        SELECT p.*
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        WHERE p.id = ?
          AND b.user_id = ?
          AND p.status = 'perlu_perbaikan'
        `,
        [paymentId, user.id]
      );

      if (!payment) {
        return res.status(404).json({
          message: 'Data pembayaran tidak valid'
        });
      }

      const ktpFile = req.files?.ktp?.[0];
      const buktiFile = req.files?.bukti?.[0];

      if (!ktpFile && !buktiFile) {
        return res.status(400).json({
          message: 'Minimal upload ulang 1 file'
        });
      }

      const newKtpPath = ktpFile
        ? '/uploads/' + ktpFile.filename
        : payment.ktp_path;

      const newBuktiPath = buktiFile
        ? '/uploads/' + buktiFile.filename
        : payment.bukti_text;

      // UPDATE PAYMENT → KUNCI UTAMA ADA DI SINI
      await run(
        `
        UPDATE payments
        SET
          ktp_path = ?,
          bukti_text = ?,
          status = 'menunggu_acc',
          admin_note = NULL
        WHERE id = ?
        `,
        [newKtpPath, newBuktiPath, paymentId]
      );

      res.json({
        message: 'Perbaikan dikirim, menunggu ACC admin'
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: 'Gagal upload ulang pembayaran'
      });
    }
  }
);

// ---------- TENANT: LIHAT PERBAIKAN TAKE OVER ----------
app.get(
  '/api/tenant/takeovers/revision',
  requireLogin,
  requireRole('penghuni'),
  async (req, res) => {
    const user = getCurrentUser(req);

    try {
      const rows = await all(
        `
        SELECT
          id,
          admin_note,
          new_ktp_path,
          status
        FROM takeovers
        WHERE old_user_id = ?
          AND status = 'perlu_perbaikan'
        ORDER BY created_at DESC
        `,
        [user.id]
      );

      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({
        message: 'Gagal ambil data perbaikan takeover'
      });
    }
  }
);



//penghuni upload ulang ktp take over
app.post(
  '/api/tenant/takeovers/:id/reupload',
  requireLogin,
  requireRole('penghuni'),
  upload.single('ktp_baru'),
  async (req, res) => {
    const user = getCurrentUser(req);
    const takeoverId = Number(req.params.id);

    if (!req.file) {
      return res.status(400).json({ message: 'KTP baru wajib diupload' });
    }

    try {
      const takeover = await get(
        `
        SELECT t.*
        FROM takeovers t
        JOIN bookings b ON b.id = t.booking_id
        WHERE t.id = ?
          AND b.user_id = ?
          AND t.status = 'perlu_perbaikan'
        `,
        [takeoverId, user.id]
      );

      if (!takeover) {
        return res.status(404).json({
          message: 'Data take over tidak valid'
        });
      }

      const newKtpPath = '/uploads/' + req.file.filename;

      await run(
        `
        UPDATE takeovers
        SET new_ktp_path = ?,
            status = 'pending',
            admin_note = NULL
        WHERE id = ?
        `,
        [newKtpPath, takeoverId]
      );

      res.json({
        message: 'Perbaikan take over dikirim, menunggu ACC admin'
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal upload ulang take over' });
    }
  }
);

// ---------- TENANT: AJUKAN PERPANJANGAN SEWA ----------
app.post(
  '/api/tenant/bookings/:id/extend',
  requireLogin,
  requireRole('penghuni'),
  uploadExtend,
  async (req, res) => {
    const user = getCurrentUser(req);
    const bookingId = Number(req.params.id);

    // ⬇⬇⬇ AMBIL NO TELP
    const { bulan, no_telp } = req.body;

    // VALIDASI BULAN
    if (!bulan || Number(bulan) <= 0) {
      return res.status(400).json({
        message: 'Bulan perpanjangan tidak valid'
      });
    }

    // VALIDASI NOMOR TELEPON
    if (!no_telp || no_telp.trim().length < 8) {
      return res.status(400).json({
        message: 'Nomor telepon wajib diisi'
      });
    }

    try {
      // CEK BOOKING
      const booking = await get(
        `
        SELECT b.*, r.harga_per_bulan
        FROM bookings b
        JOIN rooms r ON r.id = b.room_id
        WHERE b.id = ? 
          AND b.user_id = ? 
          AND b.status = 'disetujui'
        `,
        [bookingId, user.id]
      );

      if (!booking) {
        return res.status(400).json({
          message: 'Booking tidak valid'
        });
      }

      // CEK BUKTI TRANSFER
      const buktiFile = req.files?.bukti?.[0];
      if (!buktiFile) {
        return res.status(400).json({
          message: 'Bukti pembayaran wajib'
        });
      }

      // KTP OPTIONAL
      const ktpFile = req.files?.ktp?.[0];

      // HITUNG NOMINAL
      const nominal = booking.harga_per_bulan * Number(bulan);

      const buktiPath = '/uploads/' + buktiFile.filename;
      const ktpPath = ktpFile
        ? '/uploads/' + ktpFile.filename
        : booking.ktp_path;

      // ⬇⬇⬇ SIMPAN PAYMENT + NO TELP
      await run(
        `
        INSERT INTO payments
        (
          booking_id,
          nominal,
          bukti_text,
          ktp_path,
          no_telp,
          status,
          payment_type,
          extend_month,
          created_at
        )
        VALUES (?, ?, ?, ?, ?, 'menunggu_acc', 'perpanjangan', ?, ?)
        `,
        [
          bookingId,
          nominal,
          buktiPath,
          ktpPath,
          no_telp.trim(),
          Number(bulan),
          new Date().toISOString()
        ]
      );

      res.json({
        message: 'Pengajuan perpanjangan dikirim, menunggu ACC admin'
      });

    } catch (err) {
      console.error('EXTEND ERROR:', err);
      res.status(500).json({
        message: 'Gagal ajukan perpanjangan'
      });
    }
  }
);



// ---------- PENGHUNI: BOOKING & PEMBAYARAN ----------

// buat booking dari penghuni
app.post('/api/tenant/bookings', requireLogin, requireRole('penghuni'), async (req, res) => {
  const user = getCurrentUser(req);
  const { roomId, bulan } = req.body;
  if (!roomId || !bulan) {
    return res.status(400).json({ message: 'roomId dan bulan wajib diisi' });
  }

  try {
    const room = await get('SELECT * FROM rooms WHERE id = ?', [Number(roomId)]);
    if (!room) return res.status(404).json({ message: 'Kamar tidak ditemukan' });
    if (room.status === 'terisi') {
      return res.status(400).json({ message: 'Kamar sudah terisi' });
    }

    const total = room.harga_per_bulan * Number(bulan);
    const now = new Date().toISOString();

    const result = await run(
      `
      INSERT INTO bookings (user_id, room_id, bulan, total_nominal, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
      `,
      [user.id, room.id, Number(bulan), total, 'menunggu_pembayaran', now]
    );
    const booking = await get('SELECT * FROM bookings WHERE id = ?', [result.lastID]);

    res.status(201).json(booking);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error buat booking' });
  }
});

// list booking milik penghuni
app.get(
  '/api/tenant/bookings',
  requireLogin,
  requireRole('penghuni'),
  async (req, res) => {
    const user = getCurrentUser(req);

    try {
      const rows = await all(
        `
        SELECT
          b.id,
          b.status,
          b.approved_at,
          b.end_date,
          b.bulan
            + IFNULL((
              SELECT SUM(p.extend_month)
              FROM payments p
              WHERE p.booking_id = b.id
                AND p.status = 'lunas'
                AND p.payment_type = 'perpanjangan'
            ), 0) AS total_bulan,
          r.nama AS room_nama,
          (
            SELECT SUM(nominal)
            FROM payments p
            WHERE p.booking_id = b.id
              AND p.status = 'disetujui'
          ) AS total_nominal
        FROM bookings b
        JOIN rooms r ON r.id = b.room_id
        WHERE b.user_id = ?
        ORDER BY b.id DESC
        `,
        [user.id]
      );

      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal ambil booking' });
    }
  }
);


// kirim bukti pembayaran (manual, bukti_text)
app.post(
  '/api/tenant/bookings/:id/pay',
  requireLogin,
  requireRole('penghuni'),
  uploadPayment,
  async (req, res) => {
    const user = getCurrentUser(req);
    const bookingId = Number(req.params.id);
    const { no_telp } = req.body;

    try {
      const booking = await get('SELECT * FROM bookings WHERE id=? AND user_id=?', [
        bookingId,
        user.id
      ]);
      
      if (!booking) {
        return res.status(404).json({ message: 'Booking tidak ditemukan' });
      }

      if (!no_telp) {
        return res.status(400).json({ message: 'Nomor telepon wajib diisi' });
      }

      const buktiFile = req.files?.bukti?.[0];
      const ktpFile = req.files?.ktp?.[0];

      if (!buktiFile) {
        return res.status(400).json({ message: 'Bukti transfer wajib diupload' });
      }
      if (!ktpFile) {
        return res.status(400).json({ message: 'Foto KTP wajib diupload' });
      }

      const buktiPath = '/uploads/' + buktiFile.filename;
      const ktpPath = '/uploads/' + ktpFile.filename;
      const now = new Date().toISOString();
      const nominal = booking.total_nominal || 0;

      // Simpan dengan no_telp
      await run(
        `INSERT INTO payments 
         (booking_id, nominal, bukti_text, no_telp, ktp_path, status, created_at) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [bookingId, nominal, buktiPath, no_telp, ktpPath, 'pending', now]
      );

      await run('UPDATE bookings SET status=? WHERE id=?', ['menunggu_acc', bookingId]);

      res.status(201).json({
        success: true,
        message: 'Data verifikasi & bukti transfer terkirim. Menunggu ACC admin.'
      });
      
    } catch (err) {
      console.error('PAYMENT ERROR:', err);
      res.status(500).json({ message: 'Error kirim pembayaran' });
    }
  }
);


// ---------- ADMIN: APPROVE PEMBAYARAN ----------
app.post(
  '/api/admin/payments/:id/approve',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    const id = Number(req.params.id);

    try {
      // ambil payment
      const payment = await get(
        'SELECT * FROM payments WHERE id = ?',
        [id]
      );

      if (!payment) {
        return res.status(404).json({ 
          message: 'Payment tidak ditemukan' 
        });
      }

      // ambil booking
      const booking = await get(
        'SELECT * FROM bookings WHERE id = ?',
        [payment.booking_id]
      );

      if (!booking) {
        return res.status(404).json({ 
          message: 'Booking tidak ditemukan' 
        });
      }

      // CASE 1: PEMBAYARAN SEWA AWAL
      if (payment.payment_type === 'sewa' || !payment.payment_type) {
        // tanggal ACC = hari ini
        const approvedDate = new Date();
        const approvedAtStr = approvedDate.toISOString().slice(0, 10);

        // tanggal berakhir = hari ini + bulan sewa
        const endDate = new Date(approvedDate.getTime());
        endDate.setMonth(endDate.getMonth() + Number(booking.bulan));
        const endDateStr = endDate.toISOString().slice(0, 10);

        // update payment
        await run(
          'UPDATE payments SET status = ? WHERE id = ?',
          ['lunas', id]
        );

        // update booking
        await run(
          `UPDATE bookings
           SET status = ?, approved_at = ?, end_date = ?
           WHERE id = ?`,
          ['disetujui', approvedAtStr, endDateStr, booking.id]
        );

        // update room
        await run(
          'UPDATE rooms SET status = ? WHERE id = ?',
          ['terisi', booking.room_id]
        );
      }

      // CASE 2: PERPANJANGAN SEWA
      if (payment.payment_type === 'perpanjangan') {
        // basis tanggal = end_date lama, atau hari ini kalau belum ada
        const baseDate = booking.end_date
          ? new Date(booking.end_date)
          : new Date();

        const newEndDate = new Date(baseDate.getTime());
        newEndDate.setMonth(
          newEndDate.getMonth() + Number(payment.extend_month)
        );

        const newEndDateStr = newEndDate.toISOString().slice(0, 10);

        // update payment
        await run(
          'UPDATE payments SET status = ? WHERE id = ?',
          ['lunas', id]
        );

        // update booking (HANYA end_date)
        await run(
          'UPDATE bookings SET end_date = ? WHERE id = ?',
          [newEndDateStr, booking.id]
        );
      }

      const updated = await get(
        'SELECT * FROM payments WHERE id = ?',
        [id]
      );

      res.json({
        success: true,
        message: 'Pembayaran berhasil disetujui',
        payment: updated
      });
      
    } catch (err) {
      console.error('APPROVE PAYMENT ERROR:', err);
      res.status(500).json({ 
        message: 'Error approve payment',
        error: err.message 
      });
    }
  }
);


//BATAL BOOKING 
app.post(
  '/api/tenant/bookings/:id/cancel',
  requireLogin,
  requireRole('penghuni'),
  async (req, res) => {
    const user = getCurrentUser(req);
    const bookingId = Number(req.params.id);

    try {
      const booking = await get(
        `
        SELECT b.*, r.id AS room_id
        FROM bookings b
        JOIN rooms r ON r.id = b.room_id
        WHERE b.id = ? AND b.user_id = ?
        `,
        [bookingId, user.id]
      );

      if (!booking) {
        return res.status(404).json({ message: 'Booking tidak ditemukan' });
      }

      if (booking.status !== 'menunggu_pembayaran') {
        return res.status(400).json({
          message: 'Booking tidak dapat dibatalkan'
        });
      }

      // update status booking
      await run(
        `UPDATE bookings SET status='batal' WHERE id=?`,
        [bookingId]
      );

      res.json({ message: 'Booking berhasil dibatalkan' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal membatalkan booking' });
    }
  }
);

// ---------- TENANT: TAKE OVER ----------
app.post(
  '/api/tenant/bookings/:id/takeover',
  requireLogin,
  requireRole('penghuni'),
  upload.single('ktp_baru'),
  async (req, res) => {
    const user = getCurrentUser(req);
    const bookingId = Number(req.params.id);
    const { name, username, password, no_telp } = req.body;

    if (!req.file) {
      return res.status(400).json({ message: 'KTP penghuni baru wajib diupload' });
    }

    try {
      const booking = await get(
        'SELECT * FROM bookings WHERE id=? AND user_id=? AND status=?',
        [bookingId, user.id, 'disetujui']
      );

      if (!booking) {
        return res.status(400).json({ message: 'Booking tidak valid untuk take over' });
      }

      const ktpPath = '/uploads/' + req.file.filename;
      const now = new Date().toISOString();

      await run(
        `
        INSERT INTO takeovers
        (booking_id, old_user_id, new_name, new_username, new_password, new_no_telp, new_ktp_path, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          bookingId,
          user.id,
          name,
          username,
          password,
          no_telp,
          ktpPath,
          'pending',
          now
        ]
      );

      await run(
        `UPDATE bookings SET status='menunggu_takeover' WHERE id=?`,
        [bookingId]
      );

      res.json({ message: 'Pengajuan take over berhasil, menunggu ACC admin.' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal ajukan take over' });
    }
  }
);

// ---------- TENANT: KIRIM KOMPLAIN ----------
app.post(
  '/api/tenant/complaints',
  requireLogin,
  requireRole('penghuni'),
  async (req, res) => {
    const user = getCurrentUser(req);
    const { judul, pesan, booking_id } = req.body;

    if (!judul || !pesan) {
      return res.status(400).json({ message: 'Judul dan pesan wajib diisi' });
    }

    try {
      await run(
        `
  INSERT INTO complaints
  (user_id, booking_id, judul, pesan, admin_reply, status, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?)
  `,
        [
          user.id,
          booking_id ?? null,
          judul,
          pesan,
          '',                 // admin_reply default (NOT NULL)
          'pending',
          new Date().toISOString()
        ]
      );


      res.json({ message: 'Komplain berhasil dikirim' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal kirim komplain' });
    }
  }
);

// ---------- TENANT: LIHAT KOMPLAIN ----------
app.get(
  '/api/tenant/complaints',
  requireLogin,
  requireRole('penghuni'),
  async (req, res) => {
    try {
      const rows = await all(
        `
        SELECT
          judul,
          pesan,
          status,
          admin_reply,
          replied_at,
          created_at
        FROM complaints
        WHERE user_id = ?
        ORDER BY created_at DESC
        `,
        [req.session.user.id]
      );

      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal ambil komplain' });
    }
  }
);

//fungsi hitung denda
function hitungDenda(endDate, hargaPerBulan) {
  // JIKA END_DATE BELUM ADA
  if (!endDate) {
    return {
      hari_telat: 0,
      harga_per_hari: Math.floor(hargaPerBulan / 30),
      denda: 0
    };
  }

  const end = new Date(endDate);
  const now = new Date();

  const diffHari = Math.floor(
    (now.setHours(0, 0, 0, 0) - end.setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24)
  );

  const hargaPerHari = Math.floor(hargaPerBulan / 30);

  if (diffHari <= 0) {
    return {
      hari_telat: 0,
      harga_per_hari: hargaPerHari,
      denda: 0
    };
  }

  return {
    hari_telat: diffHari,
    harga_per_hari: hargaPerHari,
    denda: diffHari * hargaPerHari
  };
}

//fungsi hitung perpanjang denda * harga perbulan
function hitungPerpanjangan(hargaPerBulan, extendMonth) {
  return hargaPerBulan * extendMonth;
}

//api penghuni lihat denda
app.get(
  '/api/tenant/penalties',
  requireLogin,
  requireRole('penghuni'),
  async (req, res) => {
    const userId = req.session.user.id;

    const rows = await all(`
      SELECT
        b.id AS booking_id,
        r.nama AS nama_kamar,
        r.harga_per_bulan,
        p.jumlah_denda,
        p.deskripsi_kerusakan,
        p.status AS penalty_status,
        p.extend_month
      FROM bookings b
      JOIN rooms r ON r.id = b.room_id
      LEFT JOIN penalties p ON p.id = (
        SELECT id FROM penalties
        WHERE booking_id = b.id
        ORDER BY created_at DESC
        LIMIT 1
      )
      WHERE b.user_id = ?
        AND b.status = 'disetujui'
    `, [userId]);

    const result = rows.map(b => {
      const denda = b.jumlah_denda || 0;
      const extendMonth = b.extend_month || 0;
      const biayaPerpanjang = 0;
      return {
        booking_id: b.booking_id,
        nama_kamar: b.nama_kamar,
        harga_per_bulan: b.harga_per_bulan,
        hari_telat: 0,
        denda: denda,
        deskripsi_kerusakan: b.deskripsi_kerusakan || '',
        extend_month: 0,
        biaya_perpanjangan: biayaPerpanjang,
        total_tagihan: denda,
        penalty_status: b.penalty_status || 'belum_bayar'
      };
    });

    res.json(result);
  }
);

// ---------- PUBLIC: INFO KAMAR ----------
app.get('/api/public/rooms', async (req, res) => {
  try {
    const rooms = await all('SELECT * FROM rooms', []);
    res.json(rooms);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Error get rooms' });
  }
});

// TAMBAHKAN INI: GET detail kamar spesifik
app.get('/api/public/rooms/:id', async (req, res) => {
  try {
    const roomId = Number(req.params.id);
    const room = await get('SELECT * FROM rooms WHERE id = ?', [roomId]);
    
    if (!room) {
      return res.status(404).json({ 
        success: false,
        message: 'Kamar tidak ditemukan' 
      });
    }
    
    res.json({
      success: true,
      data: room
    });
  } catch (err) {
    console.error('Error get room detail:', err);
    res.status(500).json({ 
      success: false,
      message: 'Error get room detail' 
    });
  }
});

//api upload denda
// TENANT - BAYAR DENDA
app.post(
  '/api/tenant/penalties/pay',
  requireLogin,
  requireRole('penghuni'),
  upload.single('bukti'),
  async (req, res) => {
    console.log('FILE:', req.file);
    console.log('BODY:', req.body);

    try {
      let { booking_id, extend_month } = req.body;

      // handle kalau booking_id jadi array
      if (Array.isArray(booking_id)) {
        booking_id = booking_id.find(v => v);
      }

      const userId = req.session.user.id;

      const booking = await get(`
        SELECT b.id
        FROM bookings b
        WHERE b.id = ? AND b.user_id = ?
      `, [booking_id, userId]);

      if (!booking) {
        return res.status(404).json({ message: 'Booking tidak ditemukan' });
      }

      const penalty = await get(`
        SELECT id FROM penalties
        WHERE booking_id = ? AND user_id = ? AND status = 'belum_bayar'
        ORDER BY created_at DESC
        LIMIT 1
      `, [booking_id, userId]);

      if (!penalty) {
        return res.status(400).json({ message: 'Tidak ada denda kerusakan' });
      }

      await run(
        `UPDATE penalties
         SET bukti_transfer_path = ?, status = 'menunggu_acc'
         WHERE id = ?`,
        ['/uploads/' + req.file.filename, penalty.id]
      );

      res.json({ message: 'Pembayaran denda dikirim' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal mengirim denda' });
    }
  }
);

// Admin: List booking untuk pembuatan denda kerusakan
app.get(
  '/api/admin/bookings',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    try {
      const rows = await all(`
        SELECT 
          b.id,
          u.name AS nama_penghuni,
          r.nama AS nama_kamar,
          b.status
        FROM bookings b
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE b.status = 'disetujui'
        ORDER BY b.id DESC
      `);
      res.json(rows);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal ambil data booking' });
    }
  }
);


//admin lihat dan acc denda
app.get(
  '/api/admin/penalties',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {

    const rows = await all(`
      SELECT
        p.id AS id_denda,
        u.name AS nama_penghuni,
        r.nama AS nama_kamar,
        p.deskripsi_kerusakan,
        p.jumlah_denda,
        p.extend_month,
        p.status,
        p.created_at,
        p.bukti_transfer_path
      FROM penalties p
      JOIN users u ON u.id = p.user_id
      JOIN bookings b ON b.id = p.booking_id
      JOIN rooms r ON r.id = b.room_id
      ORDER BY p.created_at DESC
    `);

    res.json(rows);
  }
);

// Admin: Buat denda kerusakan fasilitas
app.post(
  '/api/admin/penalties/create',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    try {
      const { booking_id, jumlah_denda, deskripsi_kerusakan } = req.body;
      const booking = await get(
        `SELECT id, user_id FROM bookings WHERE id = ?`,
        [booking_id]
      );
      if (!booking) {
        return res.status(404).json({ message: 'Booking tidak ditemukan' });
      }
      await run(`
        INSERT INTO penalties
        (booking_id, user_id, jumlah_denda, hari_telat, deskripsi_kerusakan, extend_month, status, created_at)
        VALUES (?, ?, ?, 0, ?, 0, 'belum_bayar', ?)
      `, [
        booking.id,
        booking.user_id,
        parseInt(jumlah_denda || 0),
        deskripsi_kerusakan || '',
        new Date().toISOString()
      ]);
      res.json({ message: 'Denda kerusakan dibuat' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal membuat denda kerusakan' });
    }
  }
);

//admin acc denda
app.post(
  '/api/admin/penalties/:id/approve',
  requireLogin,
  requireRole('admin'),
  async (req, res) => {
    const penalty = await get(`
      SELECT booking_id, extend_month
      FROM penalties
      WHERE id = ?
    `, [req.params.id]);

    if (!penalty) {
      return res.status(404).json({ message: 'Data denda tidak ditemukan' });
    }

    // jika ada perpanjangan
    if (penalty.extend_month > 0) {
      await run(`
        UPDATE bookings
        SET end_date = date(end_date, '+' || ? || ' month')
        WHERE id = ?
      `, [penalty.extend_month, penalty.booking_id]);
    }

    await run(
      `UPDATE penalties SET status = 'lunas' WHERE id = ?`,
      [req.params.id]
    );

    res.json({ message: 'Denda disetujui & booking diperpanjang' });
  }
);

// ---------- KEUANGAN: BIAYA OPERASIONAL ----------

// GET: Daftar biaya operasional
app.get(
  '/api/finance/operational-costs',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const { tahun, bulan } = req.query;
      
      let query = `
        SELECT 
          oc.*,
          u.name AS created_by_name
        FROM operational_costs oc
        LEFT JOIN users u ON u.id = oc.created_by
        WHERE 1=1
      `;
      
      let params = [];
      
      if (tahun) {
        query += ` AND strftime('%Y', oc.created_at) = ?`;
        params.push(String(tahun));
      }
      
      if (bulan) {
        query += ` AND strftime('%m', oc.created_at) = ?`;
        params.push(String(bulan).padStart(2, '0'));
      }
      
      query += ` ORDER BY oc.created_at DESC`;
      
      console.log('Operational Costs Query:', query);
      console.log('Operational Costs Params:', params);
      
      const costs = await all(query, params);
      
      res.json(costs || []);
    } catch (err) {
      console.error('Error di endpoint GET /api/finance/operational-costs:', err);
      // Jika tabel belum ada, return array kosong
      if (err.message.includes('no such table')) {
        console.log('Table operational_costs does not exist yet, returning empty array');
        return res.json([]);
      }
      res.status(500).json({ 
        message: 'Gagal mengambil data biaya operasional',
        error: err.message 
      });
    }
  }
);

// POST: Tambah biaya operasional
app.post(
  '/api/finance/operational-costs',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const { jenis_biaya, nominal, keterangan } = req.body;
      
      if (!jenis_biaya || !nominal) {
        return res.status(400).json({ 
          message: 'Jenis biaya dan nominal harus diisi' 
        });
      }
      
      const user = getCurrentUser(req);
      
      const result = await run(
        `INSERT INTO operational_costs 
         (jenis_biaya, nominal, keterangan, created_by, created_at)
         VALUES (?, ?, ?, ?, ?)`,
        [
          jenis_biaya,
          Number(nominal),
          keterangan || '',
          user.id,
          new Date().toISOString()
        ]
      );
      
      // Ambil data yang baru ditambahkan
      const newCost = await get(
        `SELECT oc.*, u.name AS created_by_name 
         FROM operational_costs oc
         LEFT JOIN users u ON u.id = oc.created_by
         WHERE oc.id = ?`,
        [result.lastID]
      );
      
      res.json({ 
        success: true,
        message: 'Biaya operasional berhasil ditambahkan',
        data: newCost
      });
    } catch (err) {
      console.error('Error di endpoint POST /api/finance/operational-costs:', err);
      res.status(500).json({ 
        message: 'Gagal menambahkan biaya operasional',
        error: err.message 
      });
    }
  }
);

// GET statistik biaya operasional
app.get(
  '/api/finance/operational-stats',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const { tahun, bulan } = req.query;
      
      let where = '';
      const params = [];
      
      if (tahun) {
        where += ' AND tahun = ?';
        params.push(String(tahun));
      }
      
      if (bulan) {
        where += ' AND bulan = ?';
        params.push(String(bulan));
      }
      
      // Total biaya
      const total = await get(
        `SELECT 
          COUNT(*) as jumlah,
          COALESCE(SUM(total_biaya), 0) as total
         FROM operational_costs 
         WHERE 1=1 ${where}`,
        params
      );
      
      // Biaya per bulan (untuk grafik)
      const byMonth = await all(
        `SELECT 
          bulan,
          tahun,
          SUM(biaya_listrik) as listrik,
          SUM(biaya_air) as air,
          SUM(biaya_perawatan) as perawatan,
          SUM(biaya_lainnya) as lainnya,
          SUM(total_biaya) as total
         FROM operational_costs 
         WHERE 1=1 ${where}
         GROUP BY tahun, bulan
         ORDER BY tahun DESC, bulan DESC`,
        params
      );
      
      // Biaya tahun ini vs tahun lalu
      const currentYear = new Date().getFullYear();
      const lastYear = currentYear - 1;
      
      const thisYearTotal = await get(
        'SELECT COALESCE(SUM(total_biaya), 0) as total FROM operational_costs WHERE tahun = ?',
        [currentYear]
      );
      
      const lastYearTotal = await get(
        'SELECT COALESCE(SUM(total_biaya), 0) as total FROM operational_costs WHERE tahun = ?',
        [lastYear]
      );
      
      res.json({
        summary: total,
        by_month: byMonth,
        comparison: {
          this_year: thisYearTotal.total,
          last_year: lastYearTotal.total
        }
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal mengambil statistik biaya' });
    }
  }
);


// DELETE: Hapus biaya operasional
app.delete(
  '/api/finance/operational-costs/:id',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const id = Number(req.params.id);
      
      await run('DELETE FROM operational_costs WHERE id = ?', [id]);
      
      res.json({ 
        success: true,
        message: 'Biaya operasional berhasil dihapus'
      });
    } catch (err) {
      console.error('Error di endpoint DELETE /api/finance/operational-costs:', err);
      res.status(500).json({ 
        message: 'Gagal menghapus biaya operasional',
        error: err.message 
      });
    }
  }
);

// ---------- KEUANGAN: STATISTIK ----------
app.get('/api/finance/stats', requireLogin, requireRole('keuangan'), async (req, res) => {
  try {
    console.log('Getting finance stats...');
    
    // Total transaksi (pembayaran yang sudah disetujui)
    const transaksiData = await get(`
      SELECT 
        COUNT(*) AS jumlah_transaksi,
        COALESCE(SUM(nominal), 0) AS total_transaksi
      FROM payments 
      WHERE status = 'lunas'
    `);

    console.log('Transaksi data:', transaksiData);

    // Penghuni aktif (booking yang disetujui dan belum expired)
    const penghuniAktifData = await get(`
      SELECT COUNT(DISTINCT user_id) AS aktif
      FROM bookings 
      WHERE status = 'disetujui'
        AND (end_date IS NULL OR end_date > date('now'))
    `);

    console.log('Penghuni aktif data:', penghuniAktifData);

    // Total semua penghuni (yang role penghuni)
    const totalPenghuniData = await get(`
      SELECT COUNT(*) AS total
      FROM users 
      WHERE role = 'penghuni' AND active = 1
    `);

    console.log('Total penghuni data:', totalPenghuniData);

    const penghuniAktif = penghuniAktifData?.aktif || 0;
    const totalPenghuni = totalPenghuniData?.total || 0;
    const penghuniTidakAktif = Math.max(0, totalPenghuni - penghuniAktif);

    console.log('Calculated stats:', {
      total_transaksi: transaksiData?.total_transaksi || 0,
      jumlah_transaksi: transaksiData?.jumlah_transaksi || 0,
      penghuni_aktif: penghuniAktif,
      penghuni_tidak_aktif: penghuniTidakAktif
    });

    res.json({
      total_transaksi: transaksiData?.total_transaksi || 0,
      jumlah_transaksi: transaksiData?.jumlah_transaksi || 0,
      penghuni_aktif: penghuniAktif,
      penghuni_tidak_aktif: penghuniTidakAktif
    });
  } catch (err) {
    console.error('Error di endpoint /api/finance/stats:', err);
    res.status(500).json({ 
      message: 'Error get stats',
      error: err.message,
      stack: err.stack 
    });
  }
});

// ---------- KEUANGAN: LAPORAN ----------
app.get(
  '/api/finance/report',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const { tahun, bulan } = req.query;

      console.log('Getting finance report with params:', { tahun, bulan });

      // Query untuk transaksi - HAPUS KOMENTAR!
      let transaksiQuery = `
        SELECT
          p.id,
          p.status,
          p.nominal,
          p.created_at,
          u.name AS penghuni,
          r.nama AS kamar,
          p.bukti_text AS bukti_transfer_path,
          p.ktp_path
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE
          p.status = 'lunas'
      `;
      
      let transaksiParams = [];
      
      if (tahun) {
        transaksiQuery += ` AND strftime('%Y', p.created_at) = ?`;
        transaksiParams.push(String(tahun));
      }
      
      if (bulan) {
        transaksiQuery += ` AND strftime('%m', p.created_at) = ?`;
        transaksiParams.push(String(bulan).padStart(2, '0'));
      }
      
      transaksiQuery += ` ORDER BY p.created_at DESC`;
      
      console.log('Transaksi Query:', transaksiQuery);
      console.log('Transaksi Params:', transaksiParams);
      
      const transaksi = await all(transaksiQuery, transaksiParams);

      console.log('Transaksi results:', transaksi?.length || 0, 'records');

      // Query untuk takeovers
      let takeoverQuery = `
        SELECT
          u.name AS penghuni_lama,
          t.new_name AS penghuni_baru,
          r.nama AS kamar,
          t.created_at
        FROM takeovers t
        JOIN bookings b ON b.id = t.booking_id
        JOIN users u ON u.id = t.old_user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE t.status = 'selesai'
      `;
      
      let takeoverParams = [];
      
      if (tahun) {
        takeoverQuery += ` AND strftime('%Y', t.created_at) = ?`;
        takeoverParams.push(String(tahun));
      }
      
      if (bulan) {
        takeoverQuery += ` AND strftime('%m', t.created_at) = ?`;
        takeoverParams.push(String(bulan).padStart(2, '0'));
      }
      
      takeoverQuery += ` ORDER BY t.created_at DESC`;
      
      console.log('Takeover Query:', takeoverQuery);
      console.log('Takeover Params:', takeoverParams);
      
      const takeovers = await all(takeoverQuery, takeoverParams);

      console.log('Takeover results:', takeovers?.length || 0, 'records');

      res.json({
        transaksi: transaksi || [],
        takeovers: takeovers || []
      });
    } catch (err) {
      console.error('Error di endpoint /api/finance/report:', err);
      console.error('Error details:', err.message);
      res.status(500).json({ 
        message: 'Error get finance report',
        error: err.message
      });
    }
  }
);

//============= laporan sederhana =================

app.get(
  '/api/finance/report/pdf',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const { tahun, bulan } = req.query;

      const where = [];
      const params = [];

      if (tahun) {
        where.push("substr(b.approved_at,1,4)=?");
        params.push(String(tahun));
      }
      if (bulan) {
        where.push("substr(b.approved_at,6,2)=?");
        params.push(String(bulan).padStart(2, '0'));
      }

      const whereSql = where.length ? 'AND ' + where.join(' AND ') : '';

      // ===== AMBIL DATA =====
      const transaksi = await all(
        `
        SELECT
          p.nominal,
          b.approved_at AS tanggal,
          u.name AS penghuni,
          r.nama AS kamar
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE p.status='lunas'
          AND b.status='disetujui'
          ${whereSql}
        ORDER BY b.approved_at
        `,
        params
      );

      const summary = await get(
        `
        SELECT
          COUNT(*) AS jumlah,
          COALESCE(SUM(p.nominal),0) AS total
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        WHERE p.status='lunas'
          AND b.status='lunas'
          ${whereSql}
        `,
        params
      );

      // ===== SETUP PDF =====
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        'inline; filename="laporan-keuangan.pdf"'
      );

      doc.pipe(res);

      // ===== JUDUL =====
      doc.fontSize(16).text('LAPORAN KEUANGAN KOS', { align: 'center' });
      doc.moveDown();

      if (tahun || bulan) {
        doc.fontSize(10).text(
          `Filter: ${tahun || '-'} / ${bulan || '-'}`,
          { align: 'center' }
        );
        doc.moveDown();
      }

      // ===== RINGKASAN =====
      doc.fontSize(12).text('Ringkasan');
      doc.fontSize(10)
        .text(`Total Transaksi   : Rp ${Number(summary.total).toLocaleString('id-ID')}`)
        .text(`Jumlah Transaksi : ${summary.jumlah}`);
      doc.moveDown();

      // ===== TABEL TRANSAKSI =====
      doc.fontSize(12).text('Daftar Transaksi');
      doc.moveDown(0.5);

      doc.fontSize(9);
      doc.text('Tanggal', 40, doc.y, { continued: true });
      doc.text('Penghuni', 120, doc.y, { continued: true });
      doc.text('Kamar', 260, doc.y, { continued: true });
      doc.text('Nominal', 380, doc.y);
      doc.moveDown(0.3);

      transaksi.forEach(t => {
        doc.text(t.tanggal || '-', 40, doc.y, { continued: true });
        doc.text(t.penghuni, 120, doc.y, { continued: true });
        doc.text(t.kamar, 260, doc.y, { continued: true });
        doc.text(
          `Rp ${Number(t.nominal).toLocaleString('id-ID')}`,
          380,
          doc.y
        );
      });

      doc.end();
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal generate PDF' });
    }
  }
);

//=================== Laporan Lengkap =====================
app.get(
  '/api/finance/report/pdf-full',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    const { tahun, bulan } = req.query;

    try {
      // ================= DATA SEWA =================
      let whereSewa = 'WHERE p.status="disetujui"';
      const paramsSewa = [];

      if (tahun) {
        whereSewa += ' AND substr(p.created_at,1,4)=?';
        paramsSewa.push(String(tahun));
      }
      if (bulan) {
        whereSewa += ' AND substr(p.created_at,6,2)=?';
        paramsSewa.push(String(bulan).padStart(2, '0'));
      }

      const sewa = await all(`
        SELECT
          p.created_at,
          u.name AS penghuni,
          r.nama AS kamar,
          b.bulan,
          p.nominal
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        ${whereSewa}
        ORDER BY p.created_at
      `, paramsSewa);

      // ================= DATA DENDA =================
      let whereDenda = 'WHERE p.status="lunas"';
      const paramsDenda = [];

      if (tahun) {
        whereDenda += ' AND strftime("%Y", p.created_at)=?';
        paramsDenda.push(String(tahun));
      }
      if (bulan) {
        whereDenda += ' AND strftime("%m", p.created_at)=?';
        paramsDenda.push(String(bulan).padStart(2, '0'));
      }

      const denda = await all(`
        SELECT
          p.created_at,
          u.name AS penghuni,
          r.nama AS kamar,
          p.hari_telat,
          p.jumlah_denda,
          p.extend_month
        FROM penalties p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = p.user_id
        JOIN rooms r ON r.id = b.room_id
        ${whereDenda}
        ORDER BY p.created_at
      `, paramsDenda);

      // ================= HITUNG TOTAL =================
      const totalSewa = sewa.reduce((a, b) => a + Number(b.nominal), 0);
      const totalDenda = denda.reduce((a, b) => a + Number(b.jumlah_denda), 0);

      // ================= PDF =================
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="laporan-keuangan-${tahun || 'all'}-${bulan || 'all'}.pdf"`
      );

      doc.pipe(res);

      // ===== HEADER =====
      doc.fontSize(16).text('LAPORAN KEUANGAN KOS', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(10).text(
        `Periode: ${bulan || 'Semua Bulan'} ${tahun || 'Semua Tahun'}`
      );
      doc.text(`Dicetak: ${new Date().toLocaleString('id-ID')}`);
      doc.moveDown();

      // ===== RINGKASAN =====
      doc.fontSize(12).text('Ringkasan Keuangan', { underline: true });
      doc.moveDown(0.5);
      doc.text(`Total Transaksi Sewa   : Rp ${totalSewa.toLocaleString('id-ID')}`);
      doc.text(`Total Denda            : Rp ${totalDenda.toLocaleString('id-ID')}`);
      doc.text(`TOTAL PEMASUKAN        : Rp ${(totalSewa + totalDenda).toLocaleString('id-ID')}`);
      doc.moveDown();

      // ===== DETAIL SEWA =====
      doc.fontSize(12).text('Detail Transaksi Sewa', { underline: true });
      doc.moveDown(0.5);

      sewa.forEach((s, i) => {
        doc.fontSize(9).text(
          `${i + 1}. ${new Date(s.created_at).toLocaleDateString('id-ID')} | ` +
          `${s.penghuni} | ${s.kamar} | ${s.bulan} bln | Rp ${Number(s.nominal).toLocaleString('id-ID')}`
        );
      });

      doc.moveDown();

      // ===== DETAIL DENDA =====
      doc.fontSize(12).text('Detail Denda Penghuni', { underline: true });
      doc.moveDown(0.5);

      denda.forEach((d, i) => {
        doc.fontSize(9).text(
          `${i + 1}. ${new Date(d.created_at).toLocaleDateString('id-ID')} | ` +
          `${d.penghuni} | ${d.kamar} | Telat ${d.hari_telat} hari | ` +
          `Rp ${Number(d.jumlah_denda).toLocaleString('id-ID')} | Extend ${d.extend_month || 0} bln`
        );
      });

      doc.moveDown(2);
      doc.fontSize(9).text('--- Laporan dihasilkan oleh sistem ---', { align: 'center' });

      doc.end();
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: 'Gagal generate PDF keuangan' });
    }
  }
);

// ==================== PDF SUMMARY LENGKAP ====================
app.get(
  '/api/finance/report/pdf-summary',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const { tahun, bulan } = req.query;
      const user = getCurrentUser(req);
      
      console.log('Generating PDF Summary with params:', { tahun, bulan });

      // ================= AMBIL SEMUA DATA =================
      
      // 1. Data Transaksi
      let transaksiQuery = `
        SELECT
          p.id,
          p.nominal,
          p.created_at,
          u.name AS penghuni,
          r.nama AS kamar,
          p.bukti_text AS bukti_transfer_path,
          p.status,
          p.payment_type
        FROM payments p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = b.user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE p.status = 'lunas'
      `;
      
      let transaksiParams = [];
      
      if (tahun) {
        transaksiQuery += ` AND strftime('%Y', p.created_at) = ?`;
        transaksiParams.push(String(tahun));
      }
      
      if (bulan) {
        transaksiQuery += ` AND strftime('%m', p.created_at) = ?`;
        transaksiParams.push(String(bulan).padStart(2, '0'));
      }
      
      transaksiQuery += ` ORDER BY p.created_at DESC`;
      
      const transaksi = await all(transaksiQuery, transaksiParams);
      
      // 2. Data Denda
      let dendaQuery = `
        SELECT 
          p.id,
          p.created_at,
          u.name AS penghuni,
          r.nama AS kamar,
          p.hari_telat,
          p.jumlah_denda,
          p.extend_month,
          p.bukti_transfer_path,
          p.status AS penalty_status
        FROM penalties p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = p.user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE p.status = 'lunas'
      `;
      
      let dendaParams = [];
      
      if (tahun) {
        dendaQuery += ` AND strftime('%Y', p.created_at) = ?`;
        dendaParams.push(String(tahun));
      }
      
      if (bulan) {
        dendaQuery += ` AND strftime('%m', p.created_at) = ?`;
        dendaParams.push(String(bulan).padStart(2, '0'));
      }
      
      dendaQuery += ` ORDER BY p.created_at DESC`;
      
      const denda = await all(dendaQuery, dendaParams);
      
      // 3. Data Takeover
      let takeoverQuery = `
        SELECT
          u.name AS penghuni_lama,
          t.new_name AS penghuni_baru,
          r.nama AS kamar,
          t.created_at,
          t.status
        FROM takeovers t
        JOIN bookings b ON b.id = t.booking_id
        JOIN users u ON u.id = t.old_user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE t.status = 'selesai'
      `;
      
      let takeoverParams = [];
      
      if (tahun) {
        takeoverQuery += ` AND strftime('%Y', t.created_at) = ?`;
        takeoverParams.push(String(tahun));
      }
      
      if (bulan) {
        takeoverQuery += ` AND strftime('%m', t.created_at) = ?`;
        takeoverParams.push(String(bulan).padStart(2, '0'));
      }
      
      takeoverQuery += ` ORDER BY t.created_at DESC`;
      
      const takeovers = await all(takeoverQuery, takeoverParams);
      
      // 4. Data Biaya Operasional
      let biayaQuery = `
        SELECT 
          oc.*,
          u.name AS created_by_name
        FROM operational_costs oc
        LEFT JOIN users u ON u.id = oc.created_by
        WHERE 1=1
      `;
      
      let biayaParams = [];
      
      if (tahun) {
        biayaQuery += ` AND strftime('%Y', oc.created_at) = ?`;
        biayaParams.push(String(tahun));
      }
      
      if (bulan) {
        biayaQuery += ` AND strftime('%m', oc.created_at) = ?`;
        biayaParams.push(String(bulan).padStart(2, '0'));
      }
      
      biayaQuery += ` ORDER BY oc.created_at DESC`;
      
      const biayaOperasional = await all(biayaQuery, biayaParams);
      
      // 5. Statistik Ringkasan
      const totalTransaksi = transaksi.reduce((sum, t) => sum + Number(t.nominal || 0), 0);
      const totalDenda = denda.reduce((sum, d) => sum + Number(d.jumlah_denda || 0), 0);
      const totalBiaya = biayaOperasional.reduce((sum, b) => sum + Number(b.nominal || 0), 0);
      const totalPendapatan = totalTransaksi + totalDenda;
      const labaBersih = totalPendapatan - totalBiaya;
      const marginLaba = totalPendapatan > 0 ? (labaBersih / totalPendapatan * 100) : 0;
      
      // 6. Data Rekap Bulanan
      const rekapBulanan = [];
      const monthNames = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                         'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
      
      const selectedYear = tahun || new Date().getFullYear();
      
      for (let month = 1; month <= 12; month++) {
        const monthQuery = `
          SELECT 
            COUNT(*) as count,
            COALESCE(SUM(nominal), 0) as total
          FROM payments 
          WHERE status = 'disetujui'
            AND strftime('%Y', created_at) = ?
            AND strftime('%m', created_at) = ?
        `;
        
        const monthData = await get(monthQuery, [String(selectedYear), month.toString().padStart(2, '0')]);
        
        rekapBulanan.push({
          bulan: monthNames[month - 1],
          jumlah: monthData.count || 0,
          total: monthData.total || 0
        });
      }
      
      // ================= BUAT PDF =================
      const doc = new PDFDocument({ 
        size: 'A4', 
        margin: 30,
        info: {
          Title: 'Laporan Keuangan Summary',
          Author: 'Sistem Keuangan MyKos',
          Subject: 'Laporan Keuangan Bulanan',
          Keywords: 'keuangan, laporan, summary, kos'
        }
      });
      
      // Set header response
      res.setHeader('Content-Type', 'application/pdf');
      const filename = `laporan-summary-${tahun || 'all'}-${bulan || 'all'}-${Date.now()}.pdf`;
      res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
      
      doc.pipe(res);
      
      // ================= HALAMAN 1: COVER =================
      // Logo/Header
      doc.rect(0, 0, doc.page.width, 80)
         .fill('#2c3e50');
      
      doc.fillColor('white')
         .fontSize(24)
         .text('MY KOS FINANCIAL REPORT', 50, 30, { align: 'center' });
      
      doc.fontSize(16)
         .text('LAPORAN KEUANGAN SUMMARY', 50, 60, { align: 'center' });
      
      // Info periode
      doc.fillColor('#2c3e50')
         .fontSize(14)
         .moveDown(6)
         .text('PERIODE LAPORAN:', { align: 'center' });
      
      doc.fontSize(16)
         .text(`${bulan ? monthNames[parseInt(bulan) - 1] : 'Semua Bulan'} ${tahun || 'Semua Tahun'}`, 
               { align: 'center', underline: true });
      
      // Info pencetakan
      doc.fontSize(10)
         .moveDown(4)
         .text(`Dicetak oleh: ${user.name || 'Keuangan'}`, { align: 'center' })
         .text(`Tanggal cetak: ${new Date().toLocaleDateString('id-ID', { 
           weekday: 'long', 
           year: 'numeric', 
           month: 'long', 
           day: 'numeric',
           hour: '2-digit',
           minute: '2-digit'
         })}`, { align: 'center' });
      
      // Watermark
      doc.fillColor('#f0f0f0')
         .fontSize(100)
         .text('SUMMARY', 50, 300, { 
           align: 'center',
           opacity: 0.1
         });
      
      doc.addPage();
      
      // ================= HALAMAN 2: RINGKASAN EXECUTIVE =================
      doc.fillColor('#2c3e50')
         .fontSize(18)
         .text('RINGKASAN EKSEKUTIF', { underline: true });
      
      doc.moveDown(0.5);
      
      // Box summary
      const summaryY = doc.y;
      doc.rect(30, summaryY, 250, 120)
         .fill('#f8f9fa');
      
      doc.fillColor('#333')
         .fontSize(12)
         .text('PERFORMANCE SUMMARY', 40, summaryY + 15, { bold: true });
      
      let yOffset = summaryY + 40;
      
      doc.fontSize(10)
         .text(`Total Pendapatan:`, 40, yOffset)
         .fillColor('#27ae60')
         .text(`Rp ${Number(totalPendapatan).toLocaleString('id-ID')}`, 200, yOffset, { bold: true });
      
      yOffset += 20;
      doc.fillColor('#333')
         .text(`Total Biaya:`, 40, yOffset)
         .fillColor('#e74c3c')
         .text(`Rp ${Number(totalBiaya).toLocaleString('id-ID')}`, 200, yOffset, { bold: true });
      
      yOffset += 20;
      doc.fillColor('#333')
         .text(`Laba Bersih:`, 40, yOffset)
         .fillColor(labaBersih >= 0 ? '#27ae60' : '#e74c3c')
         .text(`Rp ${Number(labaBersih).toLocaleString('id-ID')}`, 200, yOffset, { bold: true });
      
      yOffset += 20;
      doc.fillColor('#333')
         .text(`Margin Laba:`, 40, yOffset)
         .fillColor(marginLaba >= 20 ? '#27ae60' : marginLaba >= 10 ? '#f39c12' : '#e74c3c')
         .text(`${marginLaba.toFixed(2)}%`, 200, yOffset, { bold: true });
      
      // Box statistik
      const statsY = summaryY;
      doc.rect(300, statsY, 250, 120)
         .fill('#e8f4f8');
      
      doc.fillColor('#333')
         .fontSize(12)
         .text('STATISTIK TRANSAKSI', 310, statsY + 15, { bold: true });
      
      yOffset = statsY + 40;
      
      doc.fontSize(10)
         .text(`Jumlah Transaksi:`, 310, yOffset)
         .fillColor('#2980b9')
         .text(transaksi.length, 450, yOffset, { bold: true });
      
      yOffset += 20;
      doc.fillColor('#333')
         .text(`Rata-rata Transaksi:`, 310, yOffset)
         .fillColor('#2980b9')
         .text(`Rp ${Number(transaksi.length > 0 ? totalTransaksi / transaksi.length : 0).toLocaleString('id-ID')}`, 
               450, yOffset, { bold: true });
      
      yOffset += 20;
      doc.fillColor('#333')
         .text(`Jumlah Denda:`, 310, yOffset)
         .fillColor('#2980b9')
         .text(denda.length, 450, yOffset, { bold: true });
      
      yOffset += 20;
      doc.fillColor('#333')
         .text(`Takeover Berhasil:`, 310, yOffset)
         .fillColor('#2980b9')
         .text(takeovers.length, 450, yOffset, { bold: true });
      
      doc.moveDown(3);
      
      // ================= HALAMAN 3: DETAIL TRANSAKSI =================
      doc.addPage();
      
      doc.fillColor('#2c3e50')
         .fontSize(18)
         .text('DETAIL TRANSAKSI', { underline: true });
      
      doc.moveDown(0.5);
      
      if (transaksi.length > 0) {
        // Tabel header
        doc.fillColor('#34495e')
           .fontSize(10)
           .text('No.', 40, doc.y)
           .text('Tanggal', 70, doc.y)
           .text('Penghuni', 130, doc.y)
           .text('Kamar', 220, doc.y)
           .text('Nominal', 300, doc.y)
           .text('Tipe', 400, doc.y);
        
        doc.moveDown(0.3);
        doc.strokeColor('#bdc3c7')
           .lineWidth(1)
           .moveTo(40, doc.y)
           .lineTo(550, doc.y)
           .stroke();
        
        doc.moveDown(0.5);
        
        // Data transaksi
        let startY = doc.y;
        transaksi.slice(0, 30).forEach((t, index) => { // Batasi 30 transaksi
          if (doc.y > 700) {
            doc.addPage();
            startY = 50;
          }
          
          doc.fillColor('#333')
             .fontSize(9)
             .text(index + 1, 40, doc.y)
             .text(new Date(t.created_at).toLocaleDateString('id-ID'), 70, doc.y)
             .text(t.penghuni.substring(0, 20), 130, doc.y)
             .text(t.kamar, 220, doc.y)
             .fillColor('#27ae60')
             .text(`Rp ${Number(t.nominal).toLocaleString('id-ID')}`, 300, doc.y)
             .fillColor('#7f8c8d')
             .text(t.payment_type || 'sewa', 400, doc.y);
          
          doc.moveDown(0.8);
        });
        
        if (transaksi.length > 30) {
          doc.moveDown();
          doc.fillColor('#e74c3c')
             .fontSize(9)
             .text(`* Menampilkan 30 dari ${transaksi.length} transaksi`, { align: 'center' });
        }
      } else {
        doc.fillColor('#7f8c8d')
           .fontSize(11)
           .text('Tidak ada data transaksi', { align: 'center' });
      }
      
      // ================= HALAMAN 4: DENDA DAN TAKE OVER =================
      doc.addPage();
      
      // Denda
      doc.fillColor('#2c3e50')
         .fontSize(18)
         .text('DATA DENDA', { underline: true });
      
      doc.moveDown(0.5);
      
      if (denda.length > 0) {
        // Tabel denda
        doc.fillColor('#34495e')
           .fontSize(10)
           .text('No.', 40, doc.y)
           .text('Penghuni', 70, doc.y)
           .text('Telat (hari)', 180, doc.y)
           .text('Denda', 250, doc.y)
           .text('Extend', 350, doc.y);
        
        doc.moveDown(0.3);
        doc.strokeColor('#bdc3c7')
           .moveTo(40, doc.y)
           .lineTo(550, doc.y)
           .stroke();
        
        doc.moveDown(0.5);
        
        denda.slice(0, 20).forEach((d, index) => {
          if (doc.y > 700) {
            doc.addPage();
          }
          
          doc.fillColor('#333')
             .fontSize(9)
             .text(index + 1, 40, doc.y)
             .text(d.penghuni.substring(0, 15), 70, doc.y)
             .text(d.hari_telat, 180, doc.y)
             .fillColor('#e74c3c')
             .text(`Rp ${Number(d.jumlah_denda).toLocaleString('id-ID')}`, 250, doc.y)
             .fillColor('#3498db')
             .text(`${d.extend_month || 0} bulan`, 350, doc.y);
          
          doc.moveDown(0.8);
        });
      } else {
        doc.fillColor('#7f8c8d')
           .fontSize(11)
           .text('Tidak ada data denda', { align: 'center' });
      }
      
      doc.moveDown(2);
      
      // Take Over
      doc.fillColor('#2c3e50')
         .fontSize(18)
         .text('DATA TAKE OVER', { underline: true });
      
      doc.moveDown(0.5);
      
      if (takeovers.length > 0) {
        doc.fillColor('#34495e')
           .fontSize(10)
           .text('No.', 40, doc.y)
           .text('Penghuni Lama', 70, doc.y)
           .text('Penghuni Baru', 200, doc.y)
           .text('Kamar', 330, doc.y)
           .text('Tanggal', 400, doc.y);
        
        doc.moveDown(0.3);
        doc.strokeColor('#bdc3c7')
           .moveTo(40, doc.y)
           .lineTo(550, doc.y)
           .stroke();
        
        doc.moveDown(0.5);
        
        takeovers.forEach((t, index) => {
          if (doc.y > 700) {
            doc.addPage();
          }
          
          doc.fillColor('#333')
             .fontSize(9)
             .text(index + 1, 40, doc.y)
             .text(t.penghuni_lama.substring(0, 15), 70, doc.y)
             .text(t.penghuni_baru.substring(0, 15), 200, doc.y)
             .text(t.kamar, 330, doc.y)
             .text(new Date(t.created_at).toLocaleDateString('id-ID'), 400, doc.y);
          
          doc.moveDown(0.8);
        });
      } else {
        doc.fillColor('#7f8c8d')
           .fontSize(11)
           .text('Tidak ada data take over', { align: 'center' });
      }
      
      // ================= HALAMAN 5: BIAYA OPERASIONAL =================
      doc.addPage();
      
      doc.fillColor('#2c3e50')
         .fontSize(18)
         .text('BIAYA OPERASIONAL', { underline: true });
      
      doc.moveDown(0.5);
      
      if (biayaOperasional.length > 0) {
        doc.fillColor('#34495e')
           .fontSize(10)
           .text('No.', 40, doc.y)
           .text('Tanggal', 70, doc.y)
           .text('Jenis Biaya', 130, doc.y)
           .text('Nominal', 250, doc.y)
           .text('Keterangan', 350, doc.y);
        
        doc.moveDown(0.3);
        doc.strokeColor('#bdc3c7')
           .moveTo(40, doc.y)
           .lineTo(550, doc.y)
           .stroke();
        
        doc.moveDown(0.5);
        
        biayaOperasional.slice(0, 25).forEach((b, index) => {
          if (doc.y > 700) {
            doc.addPage();
          }
          
          doc.fillColor('#333')
             .fontSize(9)
             .text(index + 1, 40, doc.y)
             .text(new Date(b.created_at).toLocaleDateString('id-ID'), 70, doc.y)
             .text(b.jenis_biaya.substring(0, 20), 130, doc.y)
             .fillColor('#e74c3c')
             .text(`Rp ${Number(b.nominal).toLocaleString('id-ID')}`, 250, doc.y)
             .fillColor('#7f8c8d')
             .text(b.keterangan ? b.keterangan.substring(0, 30) + '...' : '-', 350, doc.y);
          
          doc.moveDown(0.8);
        });
      } else {
        doc.fillColor('#7f8c8d')
           .fontSize(11)
           .text('Tidak ada data biaya operasional', { align: 'center' });
      }
      
      // ================= HALAMAN 6: REKAP BULANAN & KESIMPULAN =================
      doc.addPage();
      
      // Grafik rekap bulanan (text-based)
      doc.fillColor('#2c3e50')
         .fontSize(18)
         .text('REKAP BULANAN', { underline: true });
      
      doc.moveDown(0.5);
      
      // Tabel rekap bulanan
      doc.fillColor('#34495e')
         .fontSize(10)
         .text('Bulan', 50, doc.y)
         .text('Jumlah Transaksi', 150, doc.y)
         .text('Total (Rp)', 250, doc.y)
         .text('Rata-rata (Rp)', 400, doc.y);
      
      doc.moveDown(0.3);
      doc.strokeColor('#bdc3c7')
         .moveTo(50, doc.y)
         .lineTo(550, doc.y)
         .stroke();
      
      doc.moveDown(0.5);
      
      rekapBulanan.forEach((r, index) => {
        if (doc.y > 700) {
          doc.addPage();
        }
        
        const avg = r.jumlah > 0 ? r.total / r.jumlah : 0;
        
        doc.fillColor('#333')
           .fontSize(9)
           .text(r.bulan, 50, doc.y)
           .text(r.jumlah, 150, doc.y)
           .fillColor(r.total > 0 ? '#27ae60' : '#7f8c8d')
           .text(Number(r.total).toLocaleString('id-ID'), 250, doc.y)
           .fillColor(avg > 0 ? '#3498db' : '#7f8c8d')
           .text(Number(avg).toLocaleString('id-ID'), 400, doc.y);
        
        doc.moveDown(0.8);
      });
      
      doc.moveDown(2);
      
      // Kesimpulan dan Rekomendasi
      doc.fillColor('#2c3e50')
         .fontSize(18)
         .text('KESIMPULAN DAN REKOMENDASI', { underline: true });
      
      doc.moveDown(0.5);
      
      const kesimpulan = `
1. **Performance Keuangan**: ${labaBersih >= 0 ? 'Positif' : 'Negatif'} dengan laba bersih sebesar Rp ${Number(labaBersih).toLocaleString('id-ID')}
2. **Margin Profit**: ${marginLaba >= 20 ? 'Sangat Baik' : marginLaba >= 10 ? 'Baik' : 'Perlu Perbaikan'} (${marginLaba.toFixed(2)}%)
3. **Volume Transaksi**: ${transaksi.length} transaksi dengan nilai total Rp ${Number(totalTransaksi).toLocaleString('id-ID')}
4. **Pengelolaan Biaya**: ${totalBiaya > totalPendapatan * 0.5 ? 'Perlu Efisiensi' : 'Efisien'}
5. **Tingkat Denda**: ${denda.length > 0 ? 'Ada' : 'Tidak ada'} tunggakan denda dengan total Rp ${Number(totalDenda).toLocaleString('id-ID')}

**REKOMENDASI:**
${marginLaba < 10 ? '• Evaluasi struktur biaya operasional\n' : ''}
${denda.length > 5 ? '• Perketat penagihan pembayaran tepat waktu\n' : ''}
${transaksi.length === 0 ? '• Tingkatkan promosi untuk meningkatkan occupancy rate\n' : ''}
• Monitor performa keuangan secara berkala
• Optimalkan proses take over untuk mengurangi vacancy
      `;
      
      doc.fillColor('#333')
         .fontSize(10)
         .text(kesimpulan, { 
           align: 'left',
           lineGap: 5
         });
      
      // Footer dan penutup
      doc.moveDown(3);
      doc.fillColor('#7f8c8d')
         .fontSize(9)
         .text('--- Laporan ini dihasilkan secara otomatis oleh Sistem Keuangan MyKos ---', { align: 'center' })
         .text('© ' + new Date().getFullYear() + ' MyKos Management System', { align: 'center' });
      
      // ================= AKHIR PDF =================
      doc.end();
      
    } catch (err) {
      console.error('Error generate PDF summary:', err);
      res.status(500).json({ 
        success: false,
        message: 'Gagal generate PDF summary',
        error: err.message 
      });
    }
  }
);

// ==================== PDF SUMMARY ====================
app.get(
  '/api/finance/report/pdf-summary',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const { tahun, bulan } = req.query;
      
      // Data untuk summary
      const stats = await get(`
        SELECT 
          COUNT(*) as jumlah_transaksi,
          COALESCE(SUM(nominal), 0) as total_transaksi,
          AVG(nominal) as rata_transaksi
        FROM payments 
        WHERE status = 'disetujui'
      `);
      
      const penalties = await get(`
        SELECT 
          COUNT(*) as jumlah_denda,
          COALESCE(SUM(jumlah_denda), 0) as total_denda
        FROM penalties 
        WHERE status = 'lunas'
      `);
      
      const takeovers = await get(`
        SELECT 
          COUNT(*) as total_takeover,
          SUM(CASE WHEN status = 'disetujui' THEN 1 ELSE 0 END) as takeover_approved
        FROM takeovers
      `);
      
      // Buat PDF
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="summary-keuangan-${tahun || 'all'}-${bulan || 'all'}.pdf"`
      );
      
      doc.pipe(res);
      
      // Header
      doc.fontSize(18).text('SUMMARY LAPORAN KEUANGAN', { align: 'center' });
      doc.moveDown(0.5);
      doc.fontSize(12).text(`Periode: ${bulan || 'Semua Bulan'} ${tahun || 'Semua Tahun'}`, { align: 'center' });
      doc.moveDown();
      
      // Ringkasan Statistik
      doc.fontSize(14).text('RINGKASAN STATISTIK', { underline: true });
      doc.moveDown(0.5);
      
      doc.fontSize(11).text(`1. TRANSAKSI`, { bold: true });
      doc.text(`   • Total Transaksi: ${stats.jumlah_transaksi || 0}`);
      doc.text(`   • Total Nilai: Rp ${Number(stats.total_transaksi || 0).toLocaleString('id-ID')}`);
      doc.text(`   • Rata-rata: Rp ${Number(stats.rata_transaksi || 0).toLocaleString('id-ID')}`);
      doc.moveDown(0.5);
      
      doc.text(`2. DENDA`, { bold: true });
      doc.text(`   • Jumlah Denda: ${penalties.jumlah_denda || 0}`);
      doc.text(`   • Total Denda: Rp ${Number(penalties.total_denda || 0).toLocaleString('id-ID')}`);
      doc.moveDown(0.5);
      
      doc.text(`3. TAKE OVER`, { bold: true });
      doc.text(`   • Total Pengajuan: ${takeovers.total_takeover || 0}`);
      doc.text(`   • Disetujui: ${takeovers.takeover_approved || 0}`);
      doc.moveDown(0.5);
      
      doc.text(`4. BIAYA OPERASIONAL`, { bold: true });
      
      // Ambil data biaya operasional
      const operationalCosts = await all(`
        SELECT SUM(nominal) as total FROM operational_costs
      `);
      
      doc.text(`   • Total Biaya: Rp ${Number(operationalCosts[0]?.total || 0).toLocaleString('id-ID')}`);
      doc.moveDown();
      
      // Ringkasan Laba/Rugi
      doc.fontSize(14).text('ANALISIS LABA/RUGI', { underline: true });
      doc.moveDown(0.5);
      
      const totalPendapatan = (stats.total_transaksi || 0) + (penalties.total_denda || 0);
      const totalBiaya = operationalCosts[0]?.total || 0;
      const labaBersih = totalPendapatan - totalBiaya;
      const margin = totalPendapatan > 0 ? (labaBersih / totalPendapatan * 100) : 0;
      
      doc.fontSize(11);
      doc.text(`• Total Pendapatan: Rp ${Number(totalPendapatan).toLocaleString('id-ID')}`);
      doc.text(`• Total Biaya: Rp ${Number(totalBiaya).toLocaleString('id-ID')}`);
      doc.text(`• Laba Bersih: Rp ${Number(labaBersih).toLocaleString('id-ID')}`);
      doc.text(`• Margin Laba: ${margin.toFixed(2)}%`);
      doc.moveDown();
      
      // Footer
      doc.moveDown(2);
      doc.fontSize(9).text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, { align: 'center' });
      doc.text('--- Sistem Keuangan MyKos ---', { align: 'center' });
      
      doc.end();
      
    } catch (err) {
      console.error('Error generate PDF summary:', err);
      res.status(500).json({ message: 'Gagal generate PDF summary' });
    }
  }
);

// ---------- KEUANGAN: DATA DENDA ----------
app.get(
  '/api/finance/penalties',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    try {
      const { tahun, bulan } = req.query;

      console.log('Getting penalties with params:', { tahun, bulan });

      // Query untuk denda - HAPUS SEMUA KOMENTAR DALAM SQL!
      let query = `
        SELECT 
          p.id,
          p.created_at,
          u.name AS penghuni,
          r.nama AS kamar,
          p.hari_telat,
          p.jumlah_denda,
          p.extend_month,
          p.bukti_transfer_path,
          p.status AS penalty_status
        FROM penalties p
        JOIN bookings b ON b.id = p.booking_id
        JOIN users u ON u.id = p.user_id
        JOIN rooms r ON r.id = b.room_id
        WHERE p.status = 'lunas'
      `;
      
      let params = [];
      
      if (tahun) {
        query += ` AND strftime('%Y', p.created_at) = ?`;
        params.push(String(tahun));
      }
      
      if (bulan) {
        query += ` AND strftime('%m', p.created_at) = ?`;
        params.push(String(bulan).padStart(2, '0'));
      }
      
      query += ` ORDER BY p.created_at DESC`;
      
      console.log('Penalties Query:', query);
      console.log('Penalties Params:', params);
      
      const penalties = await all(query, params);

      console.log('Penalties results:', penalties?.length || 0, 'records');

      res.json(penalties || []);
    } catch (err) {
      console.error('Error di endpoint /api/finance/penalties:', err);
      res.status(500).json({ 
        message: 'Error get penalties',
        error: err.message 
      });
    }
  }
);

//route PDF
app.get(
  '/api/keuangan/dashboard/pdf',
  requireLogin,
  requireRole('keuangan'),
  async (req, res) => {
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename=laporan-keuangan.pdf');

    doc.pipe(res);

    doc.fontSize(16).text('LAPORAN KEUANGAN KOSAN', { align: 'center' });
    doc.moveDown();

    const ringkasan = await get(`SELECT SUM(nominal) total FROM payments`);
    doc.text(`Total Pendapatan: Rp ${Number(ringkasan.total || 0).toLocaleString('id-ID')}`);

    doc.end();
  }
);

// ---------- START SERVER ----------
app.listen(PORT, () => {
  console.log(`Server jalan di http://localhost:${PORT}`);
});
