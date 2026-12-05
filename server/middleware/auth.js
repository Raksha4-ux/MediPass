const jwt = require('jsonwebtoken');

// Verify a Bearer token and attach its decoded identity to the request.
function authenticate(req, res, next) {
  const authorization = req.get('authorization');
  const match = authorization && authorization.match(/^Bearer\s+(.+)$/i);

  if (!match) {
    return res.status(401).json({ message: 'Bearer token is required.' });
  }

  if (!process.env.JWT_SECRET) {
    console.error('Authentication failed: JWT_SECRET is not configured.');
    return res.status(500).json({ message: 'Authentication is not configured.' });
  }

  try {
    req.user = jwt.verify(match[1], process.env.JWT_SECRET);
    return next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid or expired token.' });
  }
}

// Restrict a route to one or more authenticated roles.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Authentication is required.' });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to access this resource.' });
    }

    return next();
  };
}

module.exports = { authenticate, requireRole };