const Data = require('../models/Data');
const Category = require('../models/Category');

// @desc    Get all data items with optional filtering
// @route   GET /api/data
// @access  Public
const getAllData = async (req, res) => {
  try {
    // Disable caching so users always get fresh filtered results
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.set('Pragma', 'no-cache');
    res.set('Expires', '0');

    let query = {};

    // Filter by categories if provided in query params
    if (req.query.categories && req.query.categories !== '') {
      const categoryNames = req.query.categories.split(',');
      console.log(`[BACKEND] Filtering datasets for categories: ${JSON.stringify(categoryNames)}`);
      
      const categoryDocs = await Category.find({
        name: { $in: categoryNames.map(name => new RegExp(`^${name.trim()}$`, 'i')) }
      });
      
      if (categoryDocs.length > 0) {
        query.category = { $in: categoryDocs.map(c => c._id) };
      } else {
        query.category = "000000000000000000000000"; 
      }
    }

    // Filter by search query if provided
    if (req.query.search && req.query.search.trim() !== '') {
      const searchTerm = req.query.search.trim();
      console.log(`[BACKEND] Searching for: "${searchTerm}"`);

      // Find if any categories vaguely match the search term
      const matchedCategories = await Category.find({
        name: { $regex: searchTerm, $options: 'i' }
      });
      
      // Check if the user typed an EXACT category name (e.g. "v" instead of just passing "v" as a partial substring to everything)
      const exactMatchCategory = matchedCategories.find(
        c => c.name.toLowerCase() === searchTerm.toLowerCase()
      );

      if (exactMatchCategory) {
        // If they typed the exact category name, assume they strictly want that category
        console.log(`[BACKEND] Exact category match found! Strictly filtering by category: ${exactMatchCategory.name}`);
        query.category = exactMatchCategory._id;
      } else {
        // Normal broad substring search across datasets
        query.$or = [
          { name: { $regex: searchTerm, $options: 'i' } },
          { location: { $regex: searchTerm, $options: 'i' } },
          { description: { $regex: searchTerm, $options: 'i' } }
        ];

        if (matchedCategories.length > 0) {
           query.$or.push({ category: { $in: matchedCategories.map(c => c._id) } });
        }
      }
    }

    const dataItems = await Data.find(query).sort({ createdAt: -1 }).populate('category', 'name');
    console.log(`[BACKEND] Sending ${dataItems.length} dataset(s) back to client`);
    res.json(dataItems);
  } catch (error) {
    console.error('[BACKEND ERROR] getAllData:', error);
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
