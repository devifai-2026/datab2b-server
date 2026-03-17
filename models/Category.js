const mongoose = require('mongoose');

const categorySchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true,
    trim: true,
  },
}, {
  timestamps: true,
  strict: false,
});

const Category = mongoose.model('Category', categorySchema);

module.exports = Category;
