const mongoose = require('mongoose');

const restaurantSchema = new mongoose.Schema(
  {
    externalId: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true, maxlength: 120 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    cuisine: { type: String, required: true, trim: true, maxlength: 60, index: true },
    description: { type: String, required: true, maxlength: 2000 },
    lat: { type: Number, required: true, min: -90, max: 90 },
    lng: { type: Number, required: true, min: -180, max: 180 },
    rating: { type: Number, required: true, min: 0, max: 5 },
    openHours: { type: String, required: true, trim: true, maxlength: 32 },
    isOpen: { type: Boolean, required: true, default: false },
    priceBand: { type: Number, required: true, min: 1, max: 4 },
  },
  { timestamps: true, strict: 'throw' },
);

restaurantSchema.index({ city: 1, cuisine: 1, isOpen: 1 });
restaurantSchema.index({ name: 'text', cuisine: 'text', city: 'text' });

module.exports =
  mongoose.models.Restaurant || mongoose.model('Restaurant', restaurantSchema);
