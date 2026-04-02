# SBM Monitor Simulator

Aplikasi web untuk monitoring dan simulasi analog-to-digital conversion (ADC) berbasis browser. Build dengan **React**, **Vite**, dan **Recharts** untuk visualisasi data real-time.

## 📋 Deskripsi

SBM Monitor Simulator adalah platform monitoring yang mensimulasikan pengumpulan data sensor dan menampilkannya dalam dashboard interaktif. Cocok untuk:
- Testing dan development ADC monitoring
- Pembelajaran sistem akuisisi data
- Prototype dashboard monitoring

## 🚀 Fitur

- 📊 Visualisasi data real-time dengan Recharts
- ⚡ Development server dengan Vite (`npm run dev`)
- 🔧 Hot Module Replacement (HMR) untuk development
- 📦 Optimized production build
- ✨ Modern React 19 dengan functional components

## 📦 Tech Stack

- **Frontend**: React 19.2.4
- **Build Tool**: Vite 8.0.1
- **Visualization**: Recharts 3.8.1
- **Linter**: ESLint 9.39.4
- **Package Manager**: npm/Node.js

## ⚙️ Setup & Installation

### Prerequisites
- Node.js >= 20.x
- npm atau yarn

### 1. Install Dependencies

```bash
npm install
```

### 2. Environment Setup (opsional)
Buat file `.env.local` jika diperlukan konfigurasi custom:

```
VITE_API_URL=http://localhost:5173
```

## 🏃 Running

### Development Server

```bash
npm run dev
```

Server akan berjalan di `http://localhost:5173/`
- Hot reload aktif untuk perubahan code
- Access dari browser lokal

### Production Build

```bash
npm run build
```

Output di folder `dist/` siap untuk deployment.

### Preview Production Build

```bash
npm run preview
```

## 📝 Linting

Check code quality:

```bash
npm run lint
```

## 📂 Project Structure

```
sbm-project-simulasi/
├── src/
│   ├── App.jsx           # Main app component
│   ├── App.css           # App styling
│   ├── main.jsx          # Entry point
│   ├── index.css         # Global styles
│   └── assets/           # Static assets
├── public/               # Public static files
├── index.html            # HTML template
├── vite.config.js        # Vite configuration
├── eslint.config.js      # ESLint rules
├── package.json          # Dependencies & scripts
└── README.md
```

## 🌐 Deployment

### Vercel / Netlify

```bash
npm run build
```

Deploy folder `dist/` ke platform pilihan.

### Docker (optional)

```dockerfile
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build
EXPOSE 5173
CMD ["npm", "run", "preview"]
```

## 🐛 Troubleshooting

### "vite: not found"
```bash
npm install
```

### Port 5173 sudah terpakai
```bash
npm run dev -- --port 3000
```

### Build error
```bash
rm -rf node_modules package-lock.json
npm install
npm run build
```

## 📄 License

MIT
python server.py
```

>  **Catatan penting:** backend harus aktif secara manual di mesin lokal (atau server dengan ST-Link fisik) setiap kali reboot/boot. Vercel tidak bisa menjalankan backend pyocd/ST-Link.

## 3. Menjalankan frontend

Jika backend sudah berjalan (default ws://localhost:8765/ws):

```bash
npm run dev
```

Buka `http://localhost:5173`.

## 4. Deploy

- Frontend: bisa di Vercel (static output `npm run build`).
- Backend: tidak bisa di Vercel (tidak ada akses USB ST-Link). Jalankan di server lokal yang terhubung ST-Link.
  Pastikan Anda mengunduh folder backend (`src/backend`) dan script `src/start_backend.sh` / `src/start_backend.ps1` untuk setup.

## 5. Mengatasi error "blocking" pada `pyocd`

Jika pesan:

```
USB scan error: DebugProbeAggregator.get_all_connected_probes() got an unexpected keyword argument 'blocking'
```

Artinya `pyocd` versi baru tidak menerima argumen `blocking`.

Solusi:

```bash
source src/backend/.venv/bin/activate
pip install "pyocd==0.35.0"
```

Atau edit `src/backend/server.py`:

```python
# from pyocd.probe.aggregator import DebugProbeAggregator
try:
    probes = DebugProbeAggregator.get_all_connected_probes(blocking=False)
except TypeError:
    probes = DebugProbeAggregator.get_all_connected_probes()
```


## 6. Tips mode production backend

- Siapkan `systemd` service:
  - `sudo cp deploy/sbm-backend.service /etc/systemd/system/`
  - `sudo systemctl enable sbm-backend`
  - `sudo systemctl start sbm-backend`
- Pastikan `nginx`/`traefik` terkonfigurasi untuk `wss://` dan API endpoint.

---

## 7. Pengembangan dan linting

- Run lint: `npm run lint`
- Run build: `npm run build`
- Sumber: `src/main.jsx`, `src/backend/server.py`.
