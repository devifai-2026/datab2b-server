const dotenv = require('dotenv');
dotenv.config();

const mongoose = require('mongoose');
const connectDB = require('../config/db');
const AdminUser = require('../models/AdminUser');

const seedAdmin = async () => {
  const name = process.env.DEMO_ADMIN_NAME || 'Administrator';
  const email = process.env.DEMO_ADMIN_EMAIL;
  const password = process.env.DEMO_ADMIN_PASSWORD;

  if (!email || !password) {
    console.error('DEMO_ADMIN_EMAIL and DEMO_ADMIN_PASSWORD must be set in .env');
    process.exit(1);
  }

  await connectDB();

  let admin = await AdminUser.findOne({ email });

  if (admin) {
    admin.name = name;
    admin.password = password;
    await admin.save();
    console.log(`Admin user updated: ${email}`);
  } else {
    admin = await AdminUser.create({ name, email, password });
    console.log(`Admin user created: ${email}`);
  }

  await mongoose.disconnect();
  process.exit(0);
};

seedAdmin().catch((error) => {
  console.error('Failed to seed admin user:', error.message);
  process.exit(1);
});
