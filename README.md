# SmartCare — Smart Hospital Management System (Phase 1)

Phase 1 implements authentication and Patient Management using:
- React + Vite
- Node.js + Express
- MongoDB Atlas / MongoDB local
- JWT authentication and bcrypt password hashing

## Requirements
- Node.js 20.19+ or 22.12+
- MongoDB Atlas connection string, or a local MongoDB instance

## 1. Configure backend
Open PowerShell in this folder:

```powershell
cd backend
Copy-Item .env.example .env
npm install
```

Edit `backend/.env` and set `MONGO_URI` and a long random `JWT_SECRET`.

## 2. Configure frontend
Open a second PowerShell window:

```powershell
cd frontend
npm install
```

## 3. Run the application
Terminal 1:
```powershell
cd backend
npm run dev
```

Terminal 2:
```powershell
cd frontend
npm run dev
```

Open the URL Vite prints (normally http://localhost:5173).

## 4. First login
Use **Create account** on the login page. Public registration always creates a `receptionist` account; it does not allow users to choose their own role. For this phase, authenticated users can manage patient records. In a later phase, add a protected admin bootstrap and finer-grained doctor/receptionist permissions.

## 5. Test the API
Backend health:
`GET http://localhost:5000/`

Patient endpoints (send `Authorization: Bearer <token>`):
- `GET /api/patients`
- `GET /api/patients?search=arun`
- `POST /api/patients`
- `GET /api/patients/:id`
- `PUT /api/patients/:id`
- `DELETE /api/patients/:id`

Example patient JSON:
```json
{
  "name": "Arun Kumar",
  "dateOfBirth": "2002-05-16",
  "gender": "Male",
  "phone": "9876543210",
  "email": "arun@example.com",
  "bloodGroup": "O+",
  "address": "Coimbatore",
  "emergencyContact": "9876500000",
  "notes": "Demo record only"
}
```

## Safety and scope
This is an academic demo, not a production-ready hospital system. Use fictional data only. Before real deployment, add stronger access controls, audit logs, rate limiting, secure cookie/session handling, encryption and backup policies, privacy review, and clinical workflow validation.
