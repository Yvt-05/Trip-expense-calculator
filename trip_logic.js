/* =============================================================
   trip_logic.js  —  SQL logic for Trip Expense Calculator
   CSVs are embedded below as constants so the app works by
   simply double-clicking the HTML file (no server needed).
   To update data: edit the CSV strings in the DATA section.
   ============================================================= */

/* ============================================================
   DATA SECTION — edit these CSV strings to update any values
   ============================================================ */

const CSV_PLACES = `place_id,place_name,state,distance_from_jaipur_km,stay_cost_per_night,food_cost_per_day,guide_cost_per_day,sightseeing_per_day,toll_per_day,top_activities
1,Jaipur,Rajasthan,0,1200,600,800,300,50,Amber Fort;City Palace;Hawa Mahal;Jantar Mantar
2,Udaipur,Rajasthan,395,1500,700,900,350,120,City Palace;Lake Pichola Boat Ride;Jagdish Temple;Sajjangarh Fort
3,Jodhpur,Rajasthan,340,1300,650,850,300,100,Mehrangarh Fort;Jaswant Thada;Clock Tower;Mandore Gardens
4,Jaisalmer,Rajasthan,550,1400,600,900,320,130,Jaisalmer Fort;Sam Sand Dunes;Patwon ki Haveli;Gadisar Lake
5,Manali,Himachal Pradesh,670,1800,750,1000,400,200,Solang Valley;Hadimba Temple;Rohtang Pass;Vashisht Baths
6,Shimla,Himachal Pradesh,580,1600,700,900,350,180,Mall Road;Christ Church;Jakhu Temple;Kufri
7,Goa,Goa,1130,2000,800,1100,500,150,Baga Beach;Fort Aguada;Old Goa Churches;Dudhsagar Falls
8,Agra,Uttar Pradesh,235,1400,650,950,400,90,Taj Mahal;Agra Fort;Fatehpur Sikri;Mehtab Bagh
9,Rishikesh,Uttarakhand,490,1100,600,800,300,160,Laxman Jhula;Rafting;Triveni Ghat Aarti;Neelkanth Temple
10,Varanasi,Uttar Pradesh,680,1300,600,900,350,140,Ganga Aarti;Kashi Vishwanath;Sarnath;Ramnagar Fort`;

const CSV_FUEL = `fuel_type,price_per_litre,last_updated
petrol,105.50,2025-06
diesel,92.30,2025-06
cng,75.00,2025-06`;

const CSV_VEHICLES = `vehicle_id,vehicle_name,fuel_type,mileage_kmpl,rental_cost_per_day
1,Car,petrol,15,1500
2,Bike,petrol,40,500
3,Van,diesel,10,2500
4,Bus,diesel,6,4000`;

/* ============================================================
   GLOBALS
   ============================================================ */
var db = null;

/* ============================================================
   BOOT — initialise sql.js and load all CSV data
   ============================================================ */
async function boot(onReady) {
    setStatus("⏳ Loading SQL engine…", "");
    try {
        const SQL = await initSqlJs({
            locateFile: function(f) {
                return "https://cdnjs.cloudflare.com/ajax/libs/sql.js/1.10.2/" + f;
            }
        });
        db = new SQL.Database();
        loadCSVsIntoSQL();
        setStatus(
            "✅ Loaded — places (" + queryVal("SELECT COUNT(*) FROM places") +
            " rows), fuel_prices (" + queryVal("SELECT COUNT(*) FROM fuel_prices") +
            " rows), vehicles (" + queryVal("SELECT COUNT(*) FROM vehicles") + " rows)",
            "ok"
        );
        if (typeof onReady === "function") onReady();
    } catch (e) {
        setStatus("❌ SQL engine failed: " + e.message, "error");
    }
}

/* ============================================================
   CSV PARSER
   ============================================================ */
function parseCSV(csvText) {
    var lines = csvText.trim().split("\n");
    var headers = lines[0].split(",").map(function(h) { return h.trim(); });
    return lines.slice(1).map(function(line) {
        var vals = line.split(",").map(function(v) { return v.trim(); });
        var obj = {};
        headers.forEach(function(h, i) { obj[h] = vals[i] !== undefined ? vals[i] : ""; });
        return obj;
    });
}

/* ============================================================
   LOAD CSVs → SQL TABLES
   ============================================================ */
function loadCSVsIntoSQL() {
    /* --- places --- */
    db.run(`CREATE TABLE IF NOT EXISTS places (
        place_id                INTEGER PRIMARY KEY,
        place_name              TEXT,
        state                   TEXT,
        distance_from_jaipur_km REAL,
        stay_cost_per_night     REAL,
        food_cost_per_day       REAL,
        guide_cost_per_day      REAL,
        sightseeing_per_day     REAL,
        toll_per_day            REAL,
        top_activities          TEXT
    )`);
    parseCSV(CSV_PLACES).forEach(function(r) {
        db.run("INSERT INTO places VALUES (?,?,?,?,?,?,?,?,?,?)", [
            r.place_id, r.place_name, r.state,
            r.distance_from_jaipur_km, r.stay_cost_per_night,
            r.food_cost_per_day, r.guide_cost_per_day,
            r.sightseeing_per_day, r.toll_per_day, r.top_activities
        ]);
    });

    /* --- fuel_prices --- */
    db.run(`CREATE TABLE IF NOT EXISTS fuel_prices (
        fuel_type       TEXT PRIMARY KEY,
        price_per_litre REAL,
        last_updated    TEXT
    )`);
    parseCSV(CSV_FUEL).forEach(function(r) {
        db.run("INSERT INTO fuel_prices VALUES (?,?,?)",
            [r.fuel_type, r.price_per_litre, r.last_updated]);
    });

    /* --- vehicles --- */
    db.run(`CREATE TABLE IF NOT EXISTS vehicles (
        vehicle_id          INTEGER PRIMARY KEY,
        vehicle_name        TEXT,
        fuel_type           TEXT,
        mileage_kmpl        REAL,
        rental_cost_per_day REAL
    )`);
    parseCSV(CSV_VEHICLES).forEach(function(r) {
        db.run("INSERT INTO vehicles VALUES (?,?,?,?,?)",
            [r.vehicle_id, r.vehicle_name, r.fuel_type,
             r.mileage_kmpl, r.rental_cost_per_day]);
    });
}

/* ============================================================
   CALCULATOR PAGE — populate dropdowns
   ============================================================ */
function populateCalcDropdowns() {
    var placeRows = sqlQuery(
        "SELECT place_id, place_name, state FROM places ORDER BY place_name"
    );
    var placeEl = document.getElementById("place");
    placeEl.innerHTML = "";
    placeRows.forEach(function(r) {
        var o = document.createElement("option");
        o.value = r.place_id;
        o.textContent = r.place_name + ", " + r.state;
        placeEl.appendChild(o);
    });
    placeEl.disabled = false;

    var vehRows = sqlQuery(
        "SELECT vehicle_id, vehicle_name, rental_cost_per_day FROM vehicles"
    );
    var vehEl = document.getElementById("vehicle");
    vehEl.innerHTML = "";
    vehRows.forEach(function(r) {
        var o = document.createElement("option");
        o.value = r.vehicle_id;
        o.textContent = r.vehicle_name;
        vehEl.appendChild(o);
    });
    vehEl.disabled = false;

    document.getElementById("calcBtn").disabled = false;
    autoFill();
}

/* ============================================================
   AUTO-FILL distance + fuel price via SQL JOIN
   ============================================================ */
function autoFill() {
    if (!db) return;
    var placeId   = document.getElementById("place").value;
    var vehicleId = document.getElementById("vehicle").value;
    var fuelType  = document.getElementById("fuelType")
                    ? document.getElementById("fuelType").value : null;
    if (!placeId || !vehicleId) return;

    // If no manual fuel type selected, read from vehicle default
    if (!fuelType) {
        var vRows = sqlQuery("SELECT fuel_type FROM vehicles WHERE vehicle_id = " + vehicleId);
        if (vRows.length) fuelType = vRows[0].fuel_type;
    }

    var rows = sqlQuery(
        "SELECT p.distance_from_jaipur_km * 2 AS km, f.price_per_litre AS fp " +
        "FROM places p, fuel_prices f " +
        "WHERE p.place_id = " + placeId + " AND f.fuel_type = '" + fuelType + "'"
    );
    if (rows.length) {
        document.getElementById("distance").value  = rows[0].km;
        document.getElementById("fuelPrice").value = rows[0].fp;
    }
}

/* ============================================================
   MAIN CALCULATION  — all arithmetic done in SQL
   ============================================================ */
function calculate() {
    var placeId   = document.getElementById("place").value;
    var vehicleId = document.getElementById("vehicle").value;
    var fuelTypeEl = document.getElementById("fuelType");
    var fuelType  = fuelTypeEl ? fuelTypeEl.value : "petrol";
    var days    = parseFloat(document.getElementById("days").value)   || 0;
    var nights  = parseFloat(document.getElementById("nights").value) || 0;
    var people  = parseFloat(document.getElementById("people").value) || 1;
    var g = document.getElementById("guide").checked  ? 1 : 0;
    var t = document.getElementById("tolls").checked  ? 1 : 0;
    var m = document.getElementById("misc").checked   ? 1 : 0;

    var rows = sqlQuery(
        "SELECT " +
        "  p.place_name, v.vehicle_name, " +
        "  v.rental_cost_per_day * " + days + " AS vehicle_cost, " +
        "  ROUND((p.distance_from_jaipur_km * 2) / v.mileage_kmpl * f.price_per_litre) AS fuel_cost, " +
        "  CASE WHEN " + t + "=1 THEN p.toll_per_day * " + days + " ELSE 0 END AS toll_cost, " +
        "  p.stay_cost_per_night * " + nights + " * CAST(CEIL(" + people + "/2.0) AS INT) AS stay_cost, " +
        "  p.food_cost_per_day * " + days + " * " + people + " AS food_cost, " +
        "  CASE WHEN " + g + "=1 THEN p.guide_cost_per_day * " + days + " ELSE 0 END AS guide_cost, " +
        "  p.sightseeing_per_day * " + days + " * " + people + " AS sightseeing_cost, " +
        "  p.distance_from_jaipur_km * 2 AS total_km, " +
        "  f.price_per_litre AS fuel_price, v.mileage_kmpl, " +
        "  '" + fuelType + "' AS fuel_type_used " +
        "FROM places p, vehicles v, fuel_prices f " +
        "WHERE p.place_id = " + placeId +
        "  AND v.vehicle_id = " + vehicleId +
        "  AND f.fuel_type = '" + fuelType + "'"
    );

    if (!rows.length) { alert("No data found."); return; }
    var r = rows[0];

    var sub   = r.vehicle_cost + r.fuel_cost + r.toll_cost +
                r.stay_cost    + r.food_cost + r.guide_cost + r.sightseeing_cost;
    var misc  = m ? Math.round(sub * 0.10) : 0;
    var total = sub + misc;

    setText("resTitle",
        r.place_name + "  ·  " + r.vehicle_name +
        "  ·  " + days + "d / " + nights + "n  ·  " + people + " pax");

    setMoney("rVehicle", r.vehicle_cost);
    document.getElementById("rFuelLabel").textContent =
        r.fuel_type_used.toUpperCase() + " · " + r.total_km + " km @ " + r.mileage_kmpl + " km/l, ₹" + r.fuel_price + "/l";
    setMoney("rFuel", r.fuel_cost);
    document.getElementById("rToll").textContent  = t ? money(r.toll_cost)  : "Not included";
    setMoney("rStay",  r.stay_cost);
    setMoney("rFood",  r.food_cost);
    document.getElementById("rGuide").textContent = g ? money(r.guide_cost) : "Not included";
    setMoney("rSight", r.sightseeing_cost);
    document.getElementById("rMisc").textContent  = m ? money(misc)         : "Not included";
    setMoney("rTotal", total);
    setMoney("rPer",   Math.round(total / people));

    document.getElementById("result").style.display = "block";
}

/* ============================================================
   RAW DATA TABLE DISPLAY
   ============================================================ */
function renderRawTables() {
    buildTable("placesTable", sqlQuery(
        "SELECT place_id AS ID, place_name AS Place, state AS State, " +
        "distance_from_jaipur_km AS [Dist km], stay_cost_per_night AS [Stay ₹], " +
        "food_cost_per_day AS [Food ₹], guide_cost_per_day AS [Guide ₹] FROM places"
    ));
    buildTable("fuelTable", sqlQuery("SELECT fuel_type AS Fuel, price_per_litre AS [₹/L], last_updated AS Updated FROM fuel_prices"));
    buildTable("vehiclesTable", sqlQuery(
        "SELECT vehicle_name AS Vehicle, fuel_type AS Fuel, " +
        "mileage_kmpl AS [Mileage km/l], rental_cost_per_day AS [Rental ₹/day] FROM vehicles"
    ));
}

function buildTable(elId, rows) {
    var el = document.getElementById(elId);
    if (!el || !rows.length) return;
    var headers = Object.keys(rows[0]);
    var html = "<table class='raw-table'><tr>" +
        headers.map(function(h) { return "<th>" + h + "</th>"; }).join("") + "</tr>";
    rows.forEach(function(r) {
        html += "<tr>" + headers.map(function(h) {
            return "<td>" + r[h] + "</td>";
        }).join("") + "</tr>";
    });
    el.innerHTML = html + "</table>";
}

/* ============================================================
   SQL HELPERS
   ============================================================ */
function sqlQuery(sql) {
    try {
        var res = db.exec(sql);
        if (!res.length) return [];
        var cols = res[0].columns, vals = res[0].values;
        return vals.map(function(row) {
            var obj = {};
            cols.forEach(function(c, i) { obj[c] = row[i]; });
            return obj;
        });
    } catch (e) {
        console.error("SQL Error:", sql, e);
        return [];
    }
}

function queryVal(sql) {
    var r = sqlQuery(sql);
    return r.length ? Object.values(r[0])[0] : null;
}

/* ============================================================
   UI HELPERS
   ============================================================ */
function setStatus(msg, cls) {
    var el = document.getElementById("statusBar");
    if (!el) return;
    el.textContent = msg;
    el.className = cls;
}

function money(n)          { return "₹" + Math.round(n).toLocaleString("en-IN"); }
function setMoney(id, n)   { setText(id, money(n)); }
function setText(id, val)  { var el = document.getElementById(id); if (el) el.textContent = val; }
