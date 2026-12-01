import mongoose from 'mongoose'

export const userRoles = Object.freeze({
  STUDENT: 'STUDENT',
  FACULTY: 'FACULTY',
  ADMIN: 'ADMIN',
})

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 254,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: Object.values(userRoles),
      required: true,
      immutable: true,
    },
    profileImageUrl: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
    strict: 'throw',
    toJSON: {
      transform(_document, result) {
        delete result.passwordHash
        delete result.__v
        return result
      },
    },
  },
)

const User = mongoose.models.User ?? mongoose.model('User', userSchema)

export default User
