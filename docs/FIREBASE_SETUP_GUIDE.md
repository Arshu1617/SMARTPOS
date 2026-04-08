# SmartPOS Firebase Integration Guide

## Overview
This guide will help you integrate your SmartPOS frontend with Firebase backend for cloud data storage and real-time synchronization.

## Prerequisites
- A Google account
- Node.js installed (for Firebase CLI)
- Your SmartPOS frontend code

## Step 1: Create Firebase Project

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Add project"
3. Enter project name: `smartpos` (or your preferred name)
4. Disable Google Analytics (optional for this project)
5. Click "Create project"

## Step 2: Register Your Web App

1. In Firebase Console, click the **Web** icon (`</>`)
2. Register app nickname: `SmartPOS Web`
3. **Check** "Also set up Firebase Hosting" (optional)
4. Click "Register app"
5. **Copy** the Firebase configuration object that appears

## Step 3: Enable Firestore Database

1. In Firebase Console sidebar, click **Firestore Database**
2. Click "Create database"
3. Select **"Start in test mode"** (we'll update rules later)
4. Choose your preferred Cloud Firestore location
5. Click "Enable"

## Step 4: Set Up Firestore Collections

Firestore will automatically create collections when you add data, but here's the planned structure:

### Collections Structure:

**products**
- `id` (auto-generated)
- `name`: string
- `barcode`: string
- `category`: string
- `price`: number
- `stock`: number
- `createdAt`: timestamp

**customers**
- `id` (auto-generated)
- `name`: string
- `phone`: string
- `email`: string
- `createdAt`: timestamp

**sales**
- `id` (auto-generated)
- `storeId`: string
- `sessionId`: string
- `customerId`: string (optional)
- `items`: array of objects
- `subtotal`: number
- `discount`: number
- `grandTotal`: number
- `paymentMethod`: string (cash/card)
- `timestamp`: timestamp

**stores**
- `id` (auto-generated)
- `name`: string
- `createdAt`: timestamp

**cashSessions**
- `id` (auto-generated)
- `storeId`: string
- `openedAt`: timestamp
- `closedAt`: timestamp (null if active)
- `openingCash`: number
- `movements`: array of objects
- `status`: string (open/closed)

**pendingBills**
- `id` (auto-generated)
- `storeId`: string
- `note`: string
- `items`: array
- `total`: number
- `createdAt`: timestamp

## Step 5: Update Firestore Security Rules

1. In Firebase Console, go to **Firestore Database** > **Rules**
2. Replace the default rules with:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Allow read/write for all collections (development mode)
    // TODO: Add proper authentication and authorization rules for production
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

3. Click **Publish**

**⚠️ Important:** These rules allow anyone to read/write. For production, implement proper authentication.

## Step 6: Update Your Frontend Code

### 6.1 Update `index.html`

Add Firebase SDK before your `app.js` script:

```html
<!-- Add before </body> tag -->
<!-- Firebase SDKs -->
<script type="module">
  import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
  import { getFirestore, collection, getDocs, addDoc, updateDoc, deleteDoc, doc, query, where, orderBy, onSnapshot, Timestamp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

  // Your web app's Firebase configuration
  const firebaseConfig = {
    apiKey: "YOUR_API_KEY",
    authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
    projectId: "YOUR_PROJECT_ID",
    storageBucket: "YOUR_PROJECT_ID.appspot.com",
    messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
    appId: "YOUR_APP_ID"
  };

  // Initialize Firebase
  const app = initializeApp(firebaseConfig);
  const db = getFirestore(app);

  // Make db and Firestore functions available globally
  window.firebaseDB = db;
  window.firestoreFunctions = {
    collection,
    getDocs,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    query,
    where,
    orderBy,
    onSnapshot,
    Timestamp
  };

  console.log("Firebase initialized successfully!");
</script>

<script src="app.js"></script>
```

### 6.2 Create Firebase Service Layer

Create a new file `firebase-service.js` to handle all Firebase operations:

```javascript
// This file should be included after Firebase initialization
class FirebaseService {
  constructor() {
    this.db = window.firebaseDB;
    this.f = window.firestoreFunctions;
    this.isOnline = true;
  }

  // Products
  async getProducts() {
    const snapshot = await this.f.getDocs(this.f.collection(this.db, 'products'));
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async addProduct(product) {
    return await this.f.addDoc(this.f.collection(this.db, 'products'), {
      ...product,
      createdAt: this.f.Timestamp.now()
    });
  }

  async updateProduct(id, updates) {
    const docRef = this.f.doc(this.db, 'products', id);
    return await this.f.updateDoc(docRef, updates);
  }

  async deleteProduct(id) {
    const docRef = this.f.doc(this.db, 'products', id);
    return await this.f.deleteDoc(docRef);
  }

  // Customers
  async getCustomers() {
    const snapshot = await this.f.getDocs(this.f.collection(this.db, 'customers'));
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async addCustomer(customer) {
    return await this.f.addDoc(this.f.collection(this.db, 'customers'), {
      ...customer,
      createdAt: this.f.Timestamp.now()
    });
  }

  // Sales
  async addSale(sale) {
    return await this.f.addDoc(this.f.collection(this.db, 'sales'), {
      ...sale,
      timestamp: this.f.Timestamp.now()
    });
  }

  async getSales(storeId = null) {
    let q = this.f.collection(this.db, 'sales');
    if (storeId) {
      q = this.f.query(q, this.f.where('storeId', '==', storeId));
    }
    const snapshot = await this.f.getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  // Stores
  async getStores() {
    const snapshot = await this.f.getDocs(this.f.collection(this.db, 'stores'));
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async addStore(store) {
    return await this.f.addDoc(this.f.collection(this.db, 'stores'), {
      ...store,
      createdAt: this.f.Timestamp.now()
    });
  }

  // Cash Sessions
  async getCashSessions(storeId) {
    const q = this.f.query(
      this.f.collection(this.db, 'cashSessions'),
      this.f.where('storeId', '==', storeId),
      this.f.orderBy('openedAt', 'desc')
    );
    const snapshot = await this.f.getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async addCashSession(session) {
    return await this.f.addDoc(this.f.collection(this.db, 'cashSessions'), session);
  }

  async updateCashSession(id, updates) {
    const docRef = this.f.doc(this.db, 'cashSessions', id);
    return await this.f.updateDoc(docRef, updates);
  }

  // Pending Bills
  async getPendingBills(storeId) {
    const q = this.f.query(
      this.f.collection(this.db, 'pendingBills'),
      this.f.where('storeId', '==', storeId)
    );
    const snapshot = await this.f.getDocs(q);
    return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
  }

  async addPendingBill(bill) {
    return await this.f.addDoc(this.f.collection(this.db, 'pendingBills'), {
      ...bill,
      createdAt: this.f.Timestamp.now()
    });
  }

  async deletePendingBill(id) {
    const docRef = this.f.doc(this.db, 'pendingBills', id);
    return await this.f.deleteDoc(docRef);
  }

  // Real-time listeners
  onProductsChange(callback) {
    return this.f.onSnapshot(
      this.f.collection(this.db, 'products'),
      (snapshot) => {
        const products = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        callback(products);
      }
    );
  }
}

// Make FirebaseService available globally
window.FirebaseService = FirebaseService;
```

## Step 7: Deploy to Firebase Hosting (Optional)

1. Install Firebase CLI:
```bash
npm install -g firebase-tools
```

2. Login to Firebase:
```bash
firebase login
```

3. Initialize Firebase in your project directory:
```bash
firebase init
```
   - Select **Hosting**
   - Choose your existing project
   - Set public directory as `.` (current directory)
   - Configure as single-page app: **No**
   - Don't overwrite existing files

4. Deploy:
```bash
firebase deploy
```

## Step 8: Testing

1. Open your `index.html` in a browser
2. Open Browser DevTools Console (F12)
3. You should see: "Firebase initialized successfully!"
4. Try creating a product - it should appear in Firebase Console > Firestore Database

## Migration Strategy

Your app currently uses localStorage. Here's a phased migration approach:

### Phase 1: Dual Write (Current + Firebase)
- Keep localStorage working
- Also write to Firebase
- Read from localStorage for backward compatibility

### Phase 2: Dual Read with Firebase Priority
- Read from Firebase first
- Fallback to localStorage if offline
- Sync localStorage with Firebase data

### Phase 3: Firebase Only
- Remove localStorage dependency
- Use Firebase as the single source of truth
- Implement offline support using Firebase's built-in offline persistence

## Security Considerations for Production

1. **Enable Firebase Authentication**
2. **Update Firestore Rules** to require authentication
3. **Add role-based access control**
4. **Validate data on write**
5. **Enable App Check** to prevent abuse

Example production rules:
```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /products/{productId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && 
                     request.auth.token.role == 'admin';
    }
    match /sales/{saleId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update, delete: if request.auth != null && 
                              request.auth.token.role == 'admin';
    }
  }
}
```

## Troubleshooting

### Issue: "Firebase not defined"
- Make sure Firebase CDN scripts are loaded before your app.js
- Check browser console for script loading errors

### Issue: "Missing or insufficient permissions"
- Check Firestore rules
- Ensure test mode is enabled for development

### Issue: Data not syncing
- Check browser console for errors
- Verify Firebase config is correct
- Check network tab for failed requests

## Next Steps

1. Replace the Firebase config placeholder with your actual config
2. Test basic CRUD operations
3. Implement real-time listeners for live data updates
4. Add offline support
5. Implement user authentication
6. Update security rules for production

## Resources

- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Getting Started](https://firebase.google.com/docs/firestore/quickstart)
- [Firebase Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
