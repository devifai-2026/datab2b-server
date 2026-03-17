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

router.get('/', getAllData);
router.post('/', createData);
router.get('/:id', getDataById);
router.put('/:id', updateData);
router.delete('/:id', deleteData);
router.get('/category/:categoryId', getDataByCategory);

module.exports = router;
