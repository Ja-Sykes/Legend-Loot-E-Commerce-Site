const jwt = require("jsonwebtoken");
const User = require("../models/User");

// Middleware to protect routes
const protect = async (req, res, next) => {
  let token;

  // Check whether the request contains an Authorization header
  // and whether it starts with "Bearer".
  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith("Bearer")
  ) {
    try {
      // Extract the token from the Authorization header.
      token = req.headers.authorization.split(" ")[1];

      // Verify the token using the secret stored in .env.
      // If invalid or expired, jwt.verify() throws an error.
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Find the user associated with the ID stored in the token.
      // Exclude the password field from the returned user document.
      req.user = await User.findById(decoded.user.id).select("-password");

      // Continue to the protected route.
      next();
    } catch (error) {
      console.error("Token verification failed: ", error);

      return res.status(401).json({
        message: "Not authorized, token failed",
      });
    }
  } else {
    return res.status(401).json({
      message: "Not authorized, no token provided",
    });
  }
};

// Middleware to check if user is admin
const admin = (req, res, next) => {
  if (req.user && req.user.role === "admin") {
    next();
  } else {
    res.status(403).json({ message: "Not authorized as an admin" });
  }
};

module.exports = { protect, admin };
