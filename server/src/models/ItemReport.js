import mongoose from 'mongoose'

const itemReportSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
      immutable: true,
    },
    type: {
      type: String,
      enum: ['LOST', 'FOUND'],
      required: true,
      immutable: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    location: {
      type: String,
      required: true,
      trim: true,
      maxlength: 160,
    },
    photo: { type: mongoose.Schema.Types.ObjectId, ref: 'ItemPhoto', default: null },
    reportedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
    status: {
      type: String,
      enum: ['OPEN', 'HANDED_OVER', 'RETURNED', 'CLAIMED'],
      required: true,
      default: 'OPEN',
      validate: {
        validator(value) {
          return this.type === 'FOUND'
            ? ['OPEN', 'HANDED_OVER', 'CLAIMED'].includes(value)
            : ['OPEN', 'RETURNED'].includes(value)
        },
        message: 'The selected status is not valid for this report type.',
      },
    },
    claimedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    claimedAt: {
      type: Date,
      default: null,
    },
    claimRequests: [{
      claimant: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
      },
      status: {
        type: String,
        enum: ['PENDING', 'APPROVED', 'REJECTED'],
        default: 'PENDING',
        required: true,
      },
      createdAt: {
        type: Date,
        default: Date.now,
      },
      decidedAt: {
        type: Date,
        default: null,
      },
    }],
  },
  {
    timestamps: true,
    strict: 'throw',
  },
)

itemReportSchema.index({ owner: 1, type: 1, createdAt: -1 })
itemReportSchema.index({ type: 1, status: 1, reportedAt: -1, createdAt: -1, _id: -1 })

const ItemReport = mongoose.models.ItemReport ?? mongoose.model('ItemReport', itemReportSchema)

export default ItemReport
