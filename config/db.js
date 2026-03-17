const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    const clientOptions = {
      serverApi: {
        version: '1',
        strict: true,
        deprecationErrors: true,
      }
    };
    const conn = await mongoose.connect(process.env.MONGO_URI, clientOptions);
    // Send a ping to confirm a successful connection
    if (conn.connection.db) {
      await conn.connection.db.admin().command({ ping: 1 });
      console.log("Pinged your deployment. You successfully connected to MongoDB!");
    }
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`Error connecting to MongoDB: ${error.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;
