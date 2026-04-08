/**
 * Firebase Service Layer for SmartPOS
 * Handles all Firebase Firestore operations
 */

class FirebaseService {
  constructor() {
    this.db = null;
    this.f = null;
    this.isInitialized = false;
    this.listeners = [];
  }

  /**
   * Initialize the service (call after Firebase is ready)
   */
  init() {
    if (window.firebaseDB && window.firestoreFunctions) {
      this.db = window.firebaseDB;
      this.f = window.firestoreFunctions;
      this.isInitialized = true;
      console.log('🔥 FirebaseService initialized');
      return true;
    }
    console.warn('⚠️ Firebase not ready yet');
    return false;
  }

  /**
   * Check if Firebase is available
   */
  isAvailable() {
    return this.isInitialized && this.db !== null;
  }

  // ========================================
  // PRODUCTS OPERATIONS
  // ========================================

  /**
   * Get all products
   */
  async getProducts() {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const snapshot = await this.f.getDocs(this.f.collection(this.db, 'products'));
      return snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      }));
    } catch (error) {
      console.error('Error getting products:', error);
      throw error;
    }
  }

  /**
   * Add a new product
   */
  async addProduct(product) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = await this.f.addDoc(this.f.collection(this.db, 'products'), {
        name: product.name,
        barcode: product.barcode || '',
        category: product.category || 'General',
        price: parseFloat(product.price) || 0,
        stock: parseInt(product.stock) || 0,
        createdAt: this.f.Timestamp.now()
      });
      
      return { id: docRef.id, ...product };
    } catch (error) {
      console.error('Error adding product:', error);
      throw error;
    }
  }

  /**
   * Update a product
   */
  async updateProduct(id, updates) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = this.f.doc(this.db, 'products', id);
      const updateData = { ...updates };
      
      // Remove id if present
      delete updateData.id;
      
      // Convert types
      if (updateData.price !== undefined) {
        updateData.price = parseFloat(updateData.price);
      }
      if (updateData.stock !== undefined) {
        updateData.stock = parseInt(updateData.stock);
      }
      
      await this.f.updateDoc(docRef, updateData);
      return { id, ...updates };
    } catch (error) {
      console.error('Error updating product:', error);
      throw error;
    }
  }

  /**
   * Delete a product
   */
  async deleteProduct(id) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = this.f.doc(this.db, 'products', id);
      await this.f.deleteDoc(docRef);
      return id;
    } catch (error) {
      console.error('Error deleting product:', error);
      throw error;
    }
  }

  /**
   * Listen to product changes in real-time
   */
  onProductsChange(callback) {
    if (!this.isAvailable()) {
      console.warn('Firebase not available for real-time updates');
      return () => {};
    }
    
    const unsubscribe = this.f.onSnapshot(
      this.f.collection(this.db, 'products'),
      (snapshot) => {
        const products = snapshot.docs.map(doc => ({ 
          id: doc.id, 
          ...doc.data() 
        }));
        callback(products);
      },
      (error) => {
        console.error('Error in products listener:', error);
      }
    );
    
    this.listeners.push(unsubscribe);
    return unsubscribe;
  }

  // ========================================
  // CUSTOMERS OPERATIONS
  // ========================================

  async getCustomers() {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const snapshot = await this.f.getDocs(this.f.collection(this.db, 'customers'));
      return snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      }));
    } catch (error) {
      console.error('Error getting customers:', error);
      throw error;
    }
  }

  async addCustomer(customer) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = await this.f.addDoc(this.f.collection(this.db, 'customers'), {
        name: customer.name,
        phone: customer.phone || '',
        email: customer.email || '',
        createdAt: this.f.Timestamp.now()
      });
      
      return { id: docRef.id, ...customer };
    } catch (error) {
      console.error('Error adding customer:', error);
      throw error;
    }
  }

  async updateCustomer(id, updates) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = this.f.doc(this.db, 'customers', id);
      const updateData = { ...updates };
      delete updateData.id;
      
      await this.f.updateDoc(docRef, updateData);
      return { id, ...updates };
    } catch (error) {
      console.error('Error updating customer:', error);
      throw error;
    }
  }

  async deleteCustomer(id) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = this.f.doc(this.db, 'customers', id);
      await this.f.deleteDoc(docRef);
      return id;
    } catch (error) {
      console.error('Error deleting customer:', error);
      throw error;
    }
  }

  // ========================================
  // SALES OPERATIONS
  // ========================================

  async addSale(sale) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = await this.f.addDoc(this.f.collection(this.db, 'sales'), {
        storeId: sale.storeId,
        sessionId: sale.sessionId,
        customerId: sale.customerId || null,
        items: sale.items,
        subtotal: parseFloat(sale.subtotal),
        discount: parseFloat(sale.discount),
        grandTotal: parseFloat(sale.grandTotal),
        paymentMethod: sale.paymentMethod,
        timestamp: this.f.Timestamp.now()
      });
      
      return { id: docRef.id, ...sale };
    } catch (error) {
      console.error('Error adding sale:', error);
      throw error;
    }
  }

  async getSales(storeId = null, limit = 100) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      let q = this.f.collection(this.db, 'sales');
      
      if (storeId) {
        q = this.f.query(
          q, 
          this.f.where('storeId', '==', storeId),
          this.f.orderBy('timestamp', 'desc')
        );
      } else {
        q = this.f.query(q, this.f.orderBy('timestamp', 'desc'));
      }
      
      const snapshot = await this.f.getDocs(q);
      return snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      }));
    } catch (error) {
      console.error('Error getting sales:', error);
      throw error;
    }
  }

  async getSaleById(saleId) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = this.f.doc(this.db, 'sales', saleId);
      const snapshot = await this.f.getDoc(docRef);
      
      if (snapshot.exists()) {
        return { id: snapshot.id, ...snapshot.data() };
      }
      return null;
    } catch (error) {
      console.error('Error getting sale:', error);
      throw error;
    }
  }

  // ========================================
  // STORES OPERATIONS
  // ========================================

  async getStores() {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const snapshot = await this.f.getDocs(this.f.collection(this.db, 'stores'));
      return snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      }));
    } catch (error) {
      console.error('Error getting stores:', error);
      throw error;
    }
  }

  async addStore(store) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = await this.f.addDoc(this.f.collection(this.db, 'stores'), {
        name: store.name,
        createdAt: this.f.Timestamp.now()
      });
      
      return { id: docRef.id, ...store };
    } catch (error) {
      console.error('Error adding store:', error);
      throw error;
    }
  }

  // ========================================
  // CASH SESSIONS OPERATIONS
  // ========================================

  async getCashSessions(storeId) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const q = this.f.query(
        this.f.collection(this.db, 'cashSessions'),
        this.f.where('storeId', '==', storeId),
        this.f.orderBy('openedAt', 'desc')
      );
      
      const snapshot = await this.f.getDocs(q);
      return snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      }));
    } catch (error) {
      console.error('Error getting cash sessions:', error);
      throw error;
    }
  }

  async addCashSession(session) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = await this.f.addDoc(this.f.collection(this.db, 'cashSessions'), {
        storeId: session.storeId,
        openedAt: this.f.Timestamp.now(),
        closedAt: null,
        openingCash: parseFloat(session.openingCash) || 0,
        movements: session.movements || [],
        status: 'open'
      });
      
      return { id: docRef.id, ...session };
    } catch (error) {
      console.error('Error adding cash session:', error);
      throw error;
    }
  }

  async updateCashSession(id, updates) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = this.f.doc(this.db, 'cashSessions', id);
      const updateData = { ...updates };
      delete updateData.id;
      
      if (updateData.closedAt === 'now') {
        updateData.closedAt = this.f.Timestamp.now();
      }
      
      await this.f.updateDoc(docRef, updateData);
      return { id, ...updates };
    } catch (error) {
      console.error('Error updating cash session:', error);
      throw error;
    }
  }

  // ========================================
  // PENDING BILLS OPERATIONS
  // ========================================

  async getPendingBills(storeId) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const q = this.f.query(
        this.f.collection(this.db, 'pendingBills'),
        this.f.where('storeId', '==', storeId),
        this.f.orderBy('createdAt', 'desc')
      );
      
      const snapshot = await this.f.getDocs(q);
      return snapshot.docs.map(doc => ({ 
        id: doc.id, 
        ...doc.data() 
      }));
    } catch (error) {
      console.error('Error getting pending bills:', error);
      throw error;
    }
  }

  async addPendingBill(bill) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = await this.f.addDoc(this.f.collection(this.db, 'pendingBills'), {
        storeId: bill.storeId,
        note: bill.note || '',
        items: bill.items,
        total: parseFloat(bill.total),
        createdAt: this.f.Timestamp.now()
      });
      
      return { id: docRef.id, ...bill };
    } catch (error) {
      console.error('Error adding pending bill:', error);
      throw error;
    }
  }

  async deletePendingBill(id) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    try {
      const docRef = this.f.doc(this.db, 'pendingBills', id);
      await this.f.deleteDoc(docRef);
      return id;
    } catch (error) {
      console.error('Error deleting pending bill:', error);
      throw error;
    }
  }

  // ========================================
  // BATCH OPERATIONS
  // ========================================

  /**
   * Sync local data to Firebase
   */
  async syncLocalDataToFirebase(localData) {
    if (!this.isAvailable()) throw new Error('Firebase not initialized');
    
    const results = {
      products: 0,
      customers: 0,
      stores: 0,
      errors: []
    };

    try {
      // Sync products
      if (localData.products) {
        for (const product of localData.products) {
          try {
            await this.addProduct(product);
            results.products++;
          } catch (error) {
            results.errors.push(`Product ${product.name}: ${error.message}`);
          }
        }
      }

      // Sync customers
      if (localData.customers) {
        for (const customer of localData.customers) {
          try {
            await this.addCustomer(customer);
            results.customers++;
          } catch (error) {
            results.errors.push(`Customer ${customer.name}: ${error.message}`);
          }
        }
      }

      // Sync stores
      if (localData.stores) {
        for (const store of localData.stores) {
          try {
            await this.addStore(store);
            results.stores++;
          } catch (error) {
            results.errors.push(`Store ${store.name}: ${error.message}`);
          }
        }
      }

      return results;
    } catch (error) {
      console.error('Error syncing data:', error);
      throw error;
    }
  }

  // ========================================
  // UTILITY METHODS
  // ========================================

  /**
   * Clean up all listeners
   */
  cleanup() {
    this.listeners.forEach(unsubscribe => {
      if (typeof unsubscribe === 'function') {
        unsubscribe();
      }
    });
    this.listeners = [];
  }

  /**
   * Convert Firestore Timestamp to Date
   */
  timestampToDate(timestamp) {
    if (!timestamp) return null;
    if (timestamp.toDate) {
      return timestamp.toDate();
    }
    return new Date(timestamp);
  }

  /**
   * Format date for display
   */
  formatDate(timestamp) {
    const date = this.timestampToDate(timestamp);
    if (!date) return 'N/A';
    
    return date.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  }
}

// Create global instance
window.firebaseService = new FirebaseService();

// Initialize when Firebase is ready
window.addEventListener('firebaseReady', () => {
  window.firebaseService.init();
  console.log('📡 FirebaseService ready for use');
});

console.log('📦 firebase-service.js loaded');
