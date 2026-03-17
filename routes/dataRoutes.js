const express = require('express');
const router = express.Router();
const { 
  getAllData, 
  getDataByCategory, 
  createData, 
  getDataById,
  updateData,
  deleteData
} = require('../controllers/dataController');

const { protect } = require('../middleware/authMiddleware');

router.get('/', getAllData);
router.post('/', protect, createData);
router.get('/:id', getDataById);
router.put('/:id', protect, updateData);
router.delete('/:id', protect, deleteData);
router.get('/category/:categoryId', getDataByCategory);

module.exports = router;
