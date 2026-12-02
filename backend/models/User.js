
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// Create a Mongoose schema that defines the structure of a User document.
// Each property below represents information that will be stored for a user in MongoDB.
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String, 
      required: true, 
      trim: true, 
    },
    email: {
      type: String,
      required: true,
      unique: true, 
      trim: true,
      match: [/.+@.+\..+/, "Please enter a valid Email address"], 
    },
    password: {
      type: String,
      required: true, 
      minLength: 6,
    },
    role: {
      type: String,
      enum: ["customer", "admin"],
      default: "customer",
    },
  },
  { timestamps: true } // Automatically creates createdAt and updatedAt fields
);

// PASSWORD HASH MIDDLEWARE
// This middleware runs BEFORE a user document is saved to MongoDB.
// Its purpose is to hash the user's password so the original password is never stored.
userSchema.pre("save", async function () {

  // Check whether the password has been modified.
  // If it hasn't changed, there is no need to hash it again.
  if (!this.isModified("password")) return;

  // Generate a random salt. The value 10 determines bcrypt's hashing cost factor.
  const salt = await bcrypt.genSalt(10);

  // Hash the original password using the generated salt.
  // Replace the plain-text password with its hashed version.
  this.password = await bcrypt.hash(this.password, salt);
});

// MATCH USER-ENTERED PASSWORD TO THE STORED HASH
// Creates a custom method that can be called on individual User documents.
// Used during login to check whether the password entered by the user is correct.
userSchema.methods.matchPassword = async function (enteredPassword) {

  // Compare the entered password against the hashed password stored in MongoDB.
  // Returns true if they match, or false if they don't.
  return await bcrypt.compare(enteredPassword, this.password);
};

// Create a Mongoose model named "User" using the schema above.
// Export it so other files (controllers, routes, etc.) can import and use it.
module.exports = mongoose.model("User", userSchema);
