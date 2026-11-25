import mongoose from 'mongoose';

// Match production DatabaseModule behavior across all unit & integration tests
mongoose.set('sanitizeFilter', true);
