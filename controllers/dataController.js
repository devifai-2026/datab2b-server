const Data = require('../models/Data');

// @desc    Get all data items
// @route   GET /api/data
// @access  Public
const getAllData = async (req, res) => {
  try {
    const dataItems = await Data.find({}).sort({ createdAt: -1 }).populate('category', 'name');
    res.json(dataItems);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get data items by category
// @route   GET /api/data/category/:categoryId
// @access  Public
const getDataByCategory = async (req, res) => {
  try {
    const dataItems = await Data.find({ category: req.params.categoryId }).populate('category', 'name');
    res.json(dataItems);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Create a data item
// @route   POST /api/data
// @access  Private/Admin
const createData = async (req, res) => {
  try {
    console.log('Create Data Request Body:', req.body);
    const { category, name, description, location, price, sampleData, totalRecords, link } = req.body;

    const dataItem = await Data.create({
      category,
      name,
      description,
      location,
      price,
      sampleData,
      totalRecords,
      link
    });

    res.status(201).json(dataItem);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Get single data item by ID
// @route   GET /api/data/:id
// @access  Public
const getDataById = async (req, res) => {
  try {
    const dataItem = await Data.findById(req.params.id).populate('category', 'name');
    if (dataItem) {
      res.json(dataItem);
    } else {
      res.status(404).json({ message: 'Data item not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Update a data item
// @route   PUT /api/data/:id
// @access  Private/Admin
const updateData = async (req, res) => {
  try {
    const { category, name, description, location, price, sampleData, totalRecords, link } = req.body;
    const dataItem = await Data.findById(req.params.id);

    if (dataItem) {
      dataItem.category = category || dataItem.category;
      dataItem.name = name || dataItem.name;
      dataItem.description = description || dataItem.description;
      dataItem.location = location || dataItem.location;
      dataItem.price = price !== undefined ? price : dataItem.price;
      dataItem.sampleData = sampleData || dataItem.sampleData;
      dataItem.totalRecords = totalRecords !== undefined ? totalRecords : dataItem.totalRecords;
      dataItem.link = link !== undefined ? link : dataItem.link;

      const updatedDataItem = await dataItem.save();
      res.json(updatedDataItem);
    } else {
      res.status(404).json({ message: 'Data item not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// @desc    Delete a data item
// @route   DELETE /api/data/:id
// @access  Private/Admin
const deleteData = async (req, res) => {
  try {
    const dataItem = await Data.findById(req.params.id);

    if (dataItem) {
      await Data.findByIdAndDelete(req.params.id);
      res.json({ message: 'Data item removed' });
    } else {
      res.status(404).json({ message: 'Data item not found' });
    }
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

module.exports = {
  getAllData,
  getDataByCategory,
  createData,
  getDataById,
  updateData,
  deleteData,
};
