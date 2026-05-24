import mongoose from 'mongoose';

const clickSchema = new mongoose.Schema({
  urlId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Url',
    required: true,
    index: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
    index: true,
  },
  country: {
    type: String,
    default: 'Unknown',
  },
  browser: {
    type: String,
    default: 'Unknown',
  },
  os: {
    type: String,
    default: 'Unknown',
  },
  deviceType: {
    type: String,
    default: 'desktop',
  },
  referrer: {
    type: String,
    default: 'direct',
  },
  ip: {
    type: String,
    default: 'Unknown',
  },
});

// Compound index to optimize analytics queries over time range per URL
clickSchema.index({ urlId: 1, timestamp: -1 });

const Click = mongoose.model('Click', clickSchema);

export default Click;
