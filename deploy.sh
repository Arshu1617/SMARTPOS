#!/bin/bash

# SmartPOS Firebase Deployment Script
# This script helps you deploy your SmartPOS to Firebase Hosting

echo "🚀 SmartPOS Firebase Deployment Helper"
echo "======================================"
echo ""

# Check if Firebase CLI is installed
if ! command -v firebase &> /dev/null
then
    echo "❌ Firebase CLI not found!"
    echo ""
    echo "Installing Firebase CLI..."
    npm install -g firebase-tools
    
    if [ $? -ne 0 ]; then
        echo "❌ Failed to install Firebase CLI"
        echo "Please install it manually:"
        echo "npm install -g firebase-tools"
        exit 1
    fi
    echo "✅ Firebase CLI installed"
fi

echo "✅ Firebase CLI found"
echo ""

# Login to Firebase
echo "📝 Logging in to Firebase..."
firebase login

if [ $? -ne 0 ]; then
    echo "❌ Firebase login failed"
    exit 1
fi

echo "✅ Logged in to Firebase"
echo ""

# Initialize Firebase (if not already initialized)
if [ ! -f "firebase.json" ]; then
    echo "🔧 Initializing Firebase..."
    echo ""
    echo "When prompted:"
    echo "1. Select: Hosting"
    echo "2. Use existing project: Select your SmartPOS project"
    echo "3. Public directory: . (current directory)"
    echo "4. Single-page app: No"
    echo "5. Don't overwrite existing files"
    echo ""
    
    firebase init hosting
    
    if [ $? -ne 0 ]; then
        echo "❌ Firebase initialization failed"
        exit 1
    fi
    
    echo "✅ Firebase initialized"
else
    echo "✅ Firebase already initialized"
fi

echo ""
echo "🏗️  Building deployment..."

# Create a .firebaserc if it doesn't exist
if [ ! -f ".firebaserc" ]; then
    echo ""
    echo "Please enter your Firebase project ID:"
    read project_id
    
    cat > .firebaserc << EOF
{
  "projects": {
    "default": "$project_id"
  }
}
EOF
    echo "✅ Created .firebaserc"
fi

# Deploy to Firebase
echo ""
echo "🚀 Deploying to Firebase Hosting..."
firebase deploy --only hosting

if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Deployment successful!"
    echo ""
    echo "🌐 Your SmartPOS is now live!"
    echo "📱 Access it from any device using your Firebase hosting URL"
    echo ""
    firebase hosting:channel:list
else
    echo "❌ Deployment failed"
    exit 1
fi

echo ""
echo "🎉 All done!"
