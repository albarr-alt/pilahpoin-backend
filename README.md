
# PilahPoin Backend

REST API untuk aplikasi PilahPoin, sebuah sistem bank sampah digital yang memungkinkan pengguna mengajukan penyetoran sampah, mendapatkan poin, dan menukarkan poin dengan produk kerajinan.

## Tech Stack
- Node.js
- Express.js
- TypeScript
- PostgreSQL
- Drizzle ORM
- JWT Authentication
- Zod Validation
- Cloudinary

## Features
- User Authentication (Register & Login)
- Role-Based Authorization (Customer & Admin)
- Waste Category Management
- Waste Deposit Management
- Waste Deposit Verification
- Product Management
- Point Transactions
- Point Redemption

## Project Structure
- `src/config/` - Database configuration and schema
- `src/controllers/` - Application business logic
- `src/middlewares/` - Authentication and authorization
- `src/routes/` - API endpoint definitions
- `src/validations/` - Request data validation

## Database
PostgreSQL with Drizzle ORM.

## API Base URL
`/api/v1`
