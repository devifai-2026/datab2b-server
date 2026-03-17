const mongoose = require('mongoose');

const dataSchema = new mongoose.Schema({
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true,
  },
  name: {
    type: String,
    required: true,
  },
  description: {
    type: String,
    required: true,
  },
  location: {
    type: String,
    required: true,
  },
  price: {
    type: Number,
    required: true,
  },
  sampleData: {
    type: Array, // Array of objects for preview
  },
  totalRecords: {
    type: Number,
    default: 0
  },
  link: {
    type: String,
    required: false,
  }
}, {
  timestamps: true,
});

const Data = mongoose.model('Data', dataSchema);

module.exports = Data;
