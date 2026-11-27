import jwt from "jsonwebtoken";

// Checks the JWT cookie and stores the user id on req.id.
const authenticateToken = (req, res, next) => {
  try {
    const token = req.cookies?.token;

    if (!token) {
      return res.status(401).json({ message: "Please log in to continue", success: false });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.id = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ message: "Session expired, please log in again", success: false });
  }
};

export default authenticateToken;
