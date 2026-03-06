const pool = require('./db');

const initDb = async () => {
  try {
    console.log('Initializing database schema...');

    await pool.query(`
      DROP TABLE IF EXISTS folio_charges CASCADE;
      DROP TABLE IF EXISTS guest_folios CASCADE;
      DROP TABLE IF EXISTS store_inventory CASCADE;
      DROP TABLE IF EXISTS restaurant_menu CASCADE;
      DROP TABLE IF EXISTS hotel_rooms CASCADE;
    `);

    // Create hotel_rooms table
    await pool.query(`
      CREATE TABLE hotel_rooms (
        id SERIAL PRIMARY KEY,
        room_number VARCHAR(10) UNIQUE NOT NULL,
        status VARCHAR(20) NOT NULL CHECK (status IN ('available', 'occupied', 'dirty'))
      );
    `);

    // Create restaurant_menu table
    await pool.query(`
      CREATE TABLE restaurant_menu (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        price DECIMAL(10, 2) NOT NULL
      );
    `);

    // Create store_inventory table
    await pool.query(`
      CREATE TABLE store_inventory (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        price DECIMAL(10, 2) NOT NULL,
        stock_quantity INTEGER NOT NULL DEFAULT 0
      );
    `);

    // Create guest_folios table
    await pool.query(`
      CREATE TABLE guest_folios (
        id SERIAL PRIMARY KEY,
        room_id INTEGER REFERENCES hotel_rooms(id) ON DELETE CASCADE,
        guest_name VARCHAR(100) NOT NULL,
        check_in_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        check_out_date TIMESTAMP,
        is_active BOOLEAN DEFAULT true
      );
    `);

    // Create folio_charges table
    await pool.query(`
      CREATE TABLE folio_charges (
        id SERIAL PRIMARY KEY,
        folio_id INTEGER REFERENCES guest_folios(id) ON DELETE CASCADE,
        description VARCHAR(255) NOT NULL,
        amount DECIMAL(10, 2) NOT NULL,
        charge_type VARCHAR(50) NOT NULL CHECK (charge_type IN ('room', 'bar', 'restaurant', 'store', 'other')),
        item_id INTEGER, -- Optional, links to menu or inventory id
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      );
    `);

    console.log('Database schema initialized successfully.');

    console.log('Populating mock data...');

    // Mock hotel rooms
    const rooms = await pool.query(`
      INSERT INTO hotel_rooms (room_number, status) VALUES
        ('101', 'available'),
        ('102', 'occupied'),
        ('103', 'dirty'),
        ('201', 'available'),
        ('202', 'occupied')
      RETURNING *;
    `);

    // Mock restaurant/bar menu
    await pool.query(`
      INSERT INTO restaurant_menu (name, price) VALUES
        ('Burger', 15.99),
        ('Pizza', 18.50),
        ('Salad', 12.00),
        ('Craft Beer', 8.50),
        ('Cocktail', 14.00)
      RETURNING *;
    `);

    // Mock store inventory
    await pool.query(`
      INSERT INTO store_inventory (name, price, stock_quantity) VALUES
        ('Chips', 3.50, 50),
        ('Soda', 2.50, 100),
        ('Toothpaste', 5.00, 20),
        ('Sunscreen', 12.00, 15),
        ('T-Shirt', 25.00, 30)
      RETURNING *;
    `);

    // Mock guest folios for occupied rooms
    const occupiedRoom102 = rooms.rows.find(r => r.room_number === '102');
    const occupiedRoom202 = rooms.rows.find(r => r.room_number === '202');

    const folios = await pool.query(`
      INSERT INTO guest_folios (room_id, guest_name) VALUES
        ($1, 'John Doe'),
        ($2, 'Jane Smith')
      RETURNING *;
    `, [occupiedRoom102.id, occupiedRoom202.id]);

    // Mock initial charges for guest folios
    await pool.query(`
      INSERT INTO folio_charges (folio_id, description, amount, charge_type) VALUES
        ($1, 'Room Rate', 150.00, 'room'),
        ($2, 'Room Rate', 200.00, 'room')
    `, [folios.rows[0].id, folios.rows[1].id]);

    console.log('Mock data populated successfully.');

  } catch (err) {
    console.error('Error initializing database schema:', err);
  } finally {
    pool.end();
  }
};

initDb();
