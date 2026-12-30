# FlipPlay — Platform Katalog Series & Movie

**FlipPlay** adalah aplikasi web katalog streaming *series* dan *movie* yang dibangun dengan arsitektur terpisah antara **REST API Laravel** (Backend) dan **HTML/JavaScript murni + Tailwind CSS v4** (Frontend) bergaya *Comic/Zine Neo-Brutalism*.

Aplikasi ini mendukung autentikasi berbasis **JWT (JSON Web Token)**, pembagian hak akses berbasis **Role (`user` & `creator`)**, manajemen konten lengkap di **Creator Studio** (termasuk upload cover *artwork* via `FormData`), serta fitur **Koleksiku** untuk menyimpan *watchlist* dan melacak *progress* episode tontonan.

---

## Teknologi yang Digunakan

### Backend
- **PHP & Laravel** (REST API)
- **MySQL** (Relational Database)
- **JWT Auth** (`tymon/jwt-auth` / `php-open-source-saver/jwt-auth`)
- **Laravel Storage** (`public` disk & symbolic link untuk file upload)

### Frontend
- **HTML5 & Vanilla JavaScript (ES6+)** (`fetch` API terpusat via `apiFetch`)
- **Tailwind CSS v4** (CLI build)
- **Google Fonts** (`Space Grotesk`, `Plus Jakarta Sans`, `Space Mono`)

---

## Struktur Folder

```text
flipplay/
├── backend/                     # Project Laravel REST API
│   ├── app/Http/Controllers/    # AuthController, MediaController, UserController
│   ├── config/cors.php          # Konfigurasi CORS (allowed_origins)
│   ├── database/                # Migrations & Seeders
│   ├── routes/api.php           # Definisi seluruh endpoint API
│   ├── storage/app/public/      # Penyimpanan file upload thumbnail
│   └── .env.example             # Template konfigurasi environment
│
├── frontend/                    # Project Frontend Statis
│   ├── css/
│   │   ├── input.css            # Sumber Tailwind CSS v4 & custom tokens
│   │   └── output.css           # Hasil compile Tailwind CLI
│   ├── js/
│   │   ├── config.js            # Konfigurasi terpusat API_BASE_URL
│   │   ├── api.js               # Pembungkus apiFetch, toast, & handler 401/422
│   │   ├── auth.js              # Login, register, logout, role UI, route guard
│   │   ├── main.js              # Logika katalog publik, search, pagination, koleksi
│   │   └── creator.js           # Logika Creator Studio (CRUD & upload FormData)
│   ├── index.html               # Halaman utama (Katalog & Koleksiku)
│   ├── login.html               # Halaman masuk (Box Office Login)
│   ├── register.html            # Halaman registrasi akun baru
│   └── creator.html             # Halaman Creator Studio (khusus role creator)
│
├── FlipPlay.postman_collection.json  # Koleksi Postman untuk pengujian API
└── README.md
```

---

## Cara Instalasi & Menjalankan Backend (Laravel)

1. **Clone repository** dan masuk ke folder backend:
   ```bash
   git clone <url-repository-kamu>
   cd backend
   ```
2. **Install dependency Composer**:
   ```bash
   composer install
   ```
3. **Salin file konfigurasi environment**:
   ```bash
   cp .env.example .env
   ```
   Sesuaikan konfigurasi database (`DB_DATABASE`, `DB_USERNAME`, `DB_PASSWORD`) di file `.env`.
4. **Generate Application Key dan JWT Secret**:
   ```bash
   php artisan key:generate
   php artisan jwt:secret
   ```
5. **Jalankan migrasi dan seeder database**:
   ```bash
   php artisan migrate --seed
   ```
6. **Buat symbolic link storage** agar file cover yang diunggah dapat diakses melalui URL publik:
   ```bash
   php artisan storage:link
   ```
7. **Pastikan konfigurasi CORS** di `config/cors.php` sudah mengizinkan origin frontend (misalnya `http://127.0.0.1:5500` untuk Live Server):
   ```php
   'allowed_origins' => ['http://127.0.0.1:5500', 'http://localhost:5500'],
   ```
   Jika mengubah konfigurasi, bersihkan cache dengan:
   ```bash
   php artisan config:clear
   ```
8. **Jalankan server Laravel**:
   ```bash
   php artisan serve
   ```
   Backend akan berjalan di `http://127.0.0.1:8000` (atau `http://localhost:8000`).

---

## Cara Menjalankan Frontend

1. Masuk ke folder `frontend` dan install dependency Tailwind CSS v4 (jika belum):
   ```bash
   cd frontend
   npm install
   ```
2. **Jalankan Tailwind CSS watcher** agar `css/output.css` ter-compile otomatis:
   ```bash
   npm run dev
   ```
3. **Pastikan base URL API** pada file `js/config.js` sudah mengarah ke server backend Laravel yang aktif:
   ```javascript
   const API_BASE_URL = 'http://127.0.0.1:8000/api';
   ```
4. **Jalankan halaman frontend** dengan membuka `index.html` menggunakan ekstensi **Live Server** di VS Code (misalnya pada `http://127.0.0.1:5500`).

---

## Akun Demo

Berikut akun yang dapat digunakan untuk menguji perbedaan hak akses (`creator` vs `user`):

| Role | Email | Password | Hak Akses |
| :--- | :--- | :--- | :--- |
| **Creator** | `admin@gmail.com` | `password` *(sesuaikan dengan seeder)* | Akses penuh Katalog, Koleksiku, dan **Creator Studio** (CRUD Media & Upload Cover) |
| **User** | `user@gmail.com` *(atau daftar baru via `register.html`)* | `password` | Akses Katalog & **Koleksiku** (menu Creator Studio disembunyikan & diblokir route guard) |

---

## Dokumentasi Endpoint API

Base URL lokal: `http://127.0.0.1:8000/api`

### 1. Autentikasi (`/api/auth`)

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Tidak | Public | Mendaftarkan akun pengguna baru (default role: `user`) |
| `POST` | `/api/auth/login` | Tidak | Public | Login pengguna dan mengembalikan token JWT serta data user |
| `GET` | `/api/auth/me` | Ya (Bearer) | `user`, `creator` | Menampilkan data profil pengguna yang sedang login |
| `POST` | `/api/auth/logout` | Ya (Bearer) | `user`, `creator` | Mengakhiri sesi login dan menginvalidasi token JWT |

### 2. Katalog & Manajemen Media (`/api/media`)

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/media` | Tidak | Public | Menampilkan daftar media dengan paginasi (`?page=`) dan pencarian (`?search=`) |
| `GET` | `/api/media/{media}` | Tidak | Public | Menampilkan detail satu media berdasarkan ID |
| `POST` | `/api/media` | Ya (Bearer) | `creator` | Menambahkan konten baru (mendukung upload file `thumbnail_path` via `FormData`) |
| `PATCH` | `/api/media/{media}` | Ya (Bearer) | `creator` | Mengubah data/cover media (dari frontend dikirim via `POST` + `_method=PATCH`) |
| `DELETE` | `/api/media/{media}` | Ya (Bearer) | `creator` | Menghapus konten media beserta file thumbnail-nya secara permanen |

### 3. Koleksi & Progress Nonton (`/api/users/{user}/collection`)

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users/{user}/collection` | Ya (Bearer) | `user`, `creator` | Menampilkan daftar media yang tersimpan pada koleksi pengguna |
| `POST` | `/api/users/{user}/collection` | Ya (Bearer) | `user`, `creator` | Menambahkan media ke dalam koleksi pengguna (`media_id`) |
| `PATCH` | `/api/users/{user}/collection/{media}` | Ya (Bearer) | `user`, `creator` | Memperbarui progress jumlah episode yang ditonton (`watched_episodes`) |
| `DELETE` | `/api/users/{user}/collection/{media}` | Ya (Bearer) | `user`, `creator` | Menghapus media tertentu dari koleksi pengguna |

### 4. Manajemen Pengguna (`/api/users`)

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/users` | Ya (Bearer) | `creator` | Menampilkan daftar seluruh pengguna |
| `POST` | `/api/users` | Ya (Bearer) | `creator` | Membuat data pengguna baru |
| `GET` | `/api/users/{user}` | Ya (Bearer) | `creator` | Menampilkan detail satu pengguna berdasarkan ID |
| `PATCH` | `/api/users/{user}` | Ya (Bearer) | `creator` | Memperbarui data pengguna |
| `DELETE` | `/api/users/{user}` | Ya (Bearer) | `creator` | Menghapus data pengguna |

---

## Catatan Pengujian

- **Upload File saat Update (`PATCH`):** Karena PHP tidak mem-parsing `multipart/form-data` pada request `PATCH` secara native, frontend mengirim request `POST` ke `/api/media/{id}` dengan menyisipkan field `_method=PATCH` di dalam `FormData`.
- **Postman Collection:** File koleksi Postman disertakan di root repository agar seluruh endpoint di atas dapat diuji langsung.