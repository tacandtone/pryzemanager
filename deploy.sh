#!/bin/bash

echo "🚀 Pryze Manager - Deployment Script"
echo "====================================="
echo ""

# Check if we're deploying to Heroku or testing locally
if [ "$1" == "heroku" ]; then
  echo "📦 Deploying to Heroku..."
  
  # Add all changes
  git add .
  
  # Commit with timestamp
  git commit -m "Deploy: $(date '+%Y-%m-%d %H:%M:%S')"
  
  # Push to Heroku
  git push heroku main
  
  echo ""
  echo "✅ Deployed to Heroku!"
  echo "🌐 Opening app..."
  heroku open
  
elif [ "$1" == "test" ]; then
  echo "🧪 Testing production build locally..."
  
  # Build
  echo "Building..."
  npm run build
  
  if [ $? -eq 0 ]; then
    echo "✅ Build successful!"
    echo ""
    echo "🚀 Starting server..."
    echo "Visit: http://localhost:3000"
    echo ""
    NODE_ENV=production npm start
  else
    echo "❌ Build failed!"
    exit 1
  fi
  
else
  echo "Usage:"
  echo "  ./deploy.sh test     - Build and test locally"
  echo "  ./deploy.sh heroku   - Deploy to Heroku"
  echo ""
  echo "Examples:"
  echo "  ./deploy.sh test     # Test production build locally"
  echo "  ./deploy.sh heroku   # Deploy to Heroku"
fi

