
document.addEventListener("DOMContentLoaded", function () {

    // 1. DARK / LIGHT MODE

    const themeToggle = document.getElementById("themeToggle");

    if (themeToggle) {

        if (localStorage.getItem("parkSmartTheme") === "light") {
            document.body.classList.add("light-mode");
            themeToggle.textContent = "🌙 Dark Mode";
        }

        themeToggle.addEventListener("click", function () {

            document.body.classList.toggle("light-mode");

            const isLight = document.body.classList.contains("light-mode");

            themeToggle.textContent =
                isLight ? "🌙 Dark Mode" : "☀️ Light Mode";

            localStorage.setItem(
                "parkSmartTheme",
                isLight ? "light" : "dark"
            );
        });
    }


    // 2. PARKING SYSTEM SETTINGS

    const totalSlots = 20;

    let occupied = [2, 5, 7, 9, 11, 14, 17, 19];
    let selectedSlot = null;
    let selectedLocationName = "City Center Parking";
    let currentSlotFilter = "all";

    let lastBookedSlot = null;
    let lastBookingID = null;


    // 3. GET HTML ELEMENTS

    const parkingGrid = document.getElementById("parkingGrid");

    const totalCount = document.getElementById("totalSlots");
    const availableCount = document.getElementById("availableSlots");
    const occupiedCount = document.getElementById("occupiedSlots");

    const bookBtn = document.getElementById("bookBtn");
    const bookingMessage = document.getElementById("bookingMessage");
    const bookingDetails = document.getElementById("bookingDetails");
    const cancelBookingBtn = document.getElementById("cancelBookingBtn");

    const durationSelect = document.getElementById("duration");
    const feeAmount = document.getElementById("feeAmount");

    const locationSearch = document.getElementById("locationSearch");
    const locationResults = document.getElementById("locationResults");
    const searchLocationBtn = document.getElementById("searchLocationBtn");
    const locationMessage = document.getElementById("locationMessage");

    const bookingHistoryList =
        document.getElementById("bookingHistoryList");


    // 4. BOOKING HISTORY

    let bookingHistory = JSON.parse(
        localStorage.getItem("parkSmartBookingHistory") || "[]"
    );


    // 5. QR CODE GENERATOR

   
function generateQRCode(booking) {

    const qrData =
        "ParkSmart Booking Ticket\n" +
        "Booking ID: " + booking.id + "\n" +
        "Parking Slot: P" + booking.slot + "\n" +
        "Vehicle: " + (booking.vehicle || "") + "\n" +
"Vehicle Number: " + (booking.vehicleNumber || "") + "\n" +
        "Vehicle: " + (booking.vehicle || "Not specified") + "\n" +
        "Location: " + booking.location + "\n" +
        "Duration: " + booking.hours + " Hours\n" +
        "Total Fee: Rs." + booking.fee + "\n" +
        "Status: Confirmed";

    const qrURL =
        "https://api.qrserver.com/v1/create-qr-code/" +
        "?size=200x200&data=" +
        encodeURIComponent(qrData);

    console.log("QR URL:", qrURL);

    return `
        <div class="parksmart-qr-ticket">
            <h3>🎫 Your QR Booking Ticket</h3>
            <img src="${qrURL}"
                 alt="ParkSmart QR Booking Ticket"
                 width="180"
                 height="180">
            <p>Scan this QR code to view your booking details.</p>
        </div>
    `;
}


    // 6. DISPLAY BOOKING HISTORY

    function displayBookingHistory() {

        if (!bookingHistoryList) return;

        bookingHistoryList.innerHTML = "";

        if (bookingHistory.length === 0) {

            bookingHistoryList.innerHTML =
                '<p class="empty-history">No bookings yet.</p>';

            return;
        }

        bookingHistory.slice().reverse().forEach(function (booking) {

            const card = document.createElement("div");
            card.className = "history-card";

            card.innerHTML = `
                <h3>Booking Confirmed ✓</h3>

                <p><b>Booking ID:</b> ${booking.id}</p>
                <p><b>Parking Slot:</b> P${booking.slot}</p>
                <p><b>Location:</b> ${booking.location}</p>
                <p><b>Duration:</b> ${booking.hours} Hours</p>
                <p><b>Total Fee:</b> ₹${booking.fee}</p>

                ${generateQRCode(booking)}
            `;

            bookingHistoryList.appendChild(card);
        });
    }


    // 7. UPDATE PARKING DASHBOARD

    function updateDashboard() {

        if (totalCount) {
            totalCount.textContent = totalSlots;
        }

        if (availableCount) {
            availableCount.textContent = totalSlots - occupied.length;
        }

        if (occupiedCount) {
            occupiedCount.textContent = occupied.length;
        }
    }


    // 8. DISPLAY PARKING SLOTS

    function displaySlots() {

        if (!parkingGrid) return;

        parkingGrid.innerHTML = "";

        for (let i = 1; i <= totalSlots; i++) {

            const isOccupied = occupied.includes(i);

            if (currentSlotFilter === "available" && isOccupied) {
                continue;
            }

            if (currentSlotFilter === "occupied" && !isOccupied) {
                continue;
            }

            const slot = document.createElement("button");

            slot.type = "button";
            slot.classList.add("slot");

            if (isOccupied) {

                slot.classList.add("occupied");
                slot.textContent = "P" + i + " 🔴";
                slot.disabled = true;

            } else {

                slot.classList.add("available");
                slot.textContent = "P" + i + " 🟢";

                if (selectedSlot === i) {
                    slot.classList.add("selected");
                    slot.textContent = "P" + i + " 🔵";
                }

                slot.addEventListener("click", function () {

                    selectedSlot = i;

                    bookingMessage.textContent =
                        "You selected Parking Slot P" + i;

                    bookBtn.disabled = false;

                    displaySlots();
                });
            }

            parkingGrid.appendChild(slot);
        }

        updateDashboard();
    }


    // 9. PARKING FEE CALCULATOR

    if (durationSelect && feeAmount) {

        durationSelect.addEventListener("change", function () {

            const hours = Number(durationSelect.value);
            const fee = hours * 30;

            feeAmount.textContent = "Estimated Fee: ₹" + fee;
        });
    }


    // 10. BOOK PARKING SLOT + QR TICKET

    bookBtn.addEventListener("click", function () {

       
if (selectedSlot === null) {
    alert("Please select a parking slot first!");
    return;
}

const vehicleType = document.getElementById("vehicleType");
const selectedVehicle = vehicleType ? vehicleType.value : "";
const vehicleNumberInput = document.getElementById("vehicleNumber");
const vehicleNumber = vehicleNumberInput
    ? vehicleNumberInput.value.trim().toUpperCase()
    : "";

if (!vehicleNumber) {
    alert("Please enter your vehicle registration number!");
    vehicleNumberInput.focus();
    return;
}

if (!selectedVehicle) {
    alert("Please select your vehicle: Car or Bike!");
    if (vehicleType) vehicleType.focus();
    return;
}

const bookedSlot = selectedSlot;


        const bookingID =
            "PS" + Date.now().toString().slice(-6);

        const selectedHours = durationSelect
            ? Number(durationSelect.value)
            : 1;

        const totalFee = selectedHours * 30;

        lastBookedSlot = bookedSlot;
        lastBookingID = bookingID;

      const bookingRecord = {
    id: bookingID,
    slot: bookedSlot,
    location: selectedLocationName,
    vehicle: selectedVehicle,
    vehicleNumber: vehicleNumber,
    hours: selectedHours,
    fee: totalFee
};

        // Save booking history

        bookingHistory.push(bookingRecord);

        localStorage.setItem(
            "parkSmartBookingHistory",
            JSON.stringify(bookingHistory)
        );

        displayBookingHistory();

        // Mark slot occupied

        occupied.push(bookedSlot);

        bookingMessage.textContent = "Booking Successful!";
console.log("BOOKING RECORD:", bookingRecord);
        // Display booking receipt and QR code

        if (bookingDetails) {

            bookingDetails.hidden = false;

            bookingDetails.innerHTML = `
                <h3>✓ Booking Confirmed!</h3>

                <p><b>Booking ID:</b> ${bookingID}</p>
                <p><b>Parking Slot:</b> P${bookedSlot}</p>
                <p><b>Vehicle:</b> ${selectedVehicle}</p>
                <p><b>Vehicle Number:</b> ${vehicleNumber}</p>
                <p><b>Location:</b> ${selectedLocationName}</p>
                <p><b>Duration:</b> ${selectedHours} Hours</p>
                <p><b>Total Fee:</b> ₹${totalFee}</p>
                <p><b>Status:</b> Confirmed</p>
                <p><b>System:</b> ParkSmart</p>

                ${generateQRCode(bookingRecord)}
            `;
        }

        if (cancelBookingBtn) {
            cancelBookingBtn.hidden = false;
        }

        selectedSlot = null;
        bookBtn.disabled = true;

        displaySlots();
        updateAdminDashboard();

    });


    // 11. ADMIN DASHBOARD

    function updateAdminDashboard() {

        const adminTotal = document.getElementById("adminTotal");
        const adminAvailable = document.getElementById("adminAvailable");
        const adminOccupied = document.getElementById("adminOccupied");
        const adminBookingList = document.getElementById("adminBookingList");

        if (adminTotal) {
            adminTotal.textContent = totalSlots;
        }

        if (adminAvailable) {
            adminAvailable.textContent = totalSlots - occupied.length;
        }

        if (adminOccupied) {
            adminOccupied.textContent = occupied.length;
        }

        if (adminBookingList) {

            adminBookingList.innerHTML = "";

            occupied.forEach(function (slotNumber) {

                const item = document.createElement("div");
                item.className = "admin-slot";

                item.innerHTML = `
                    <span>Parking Slot P${slotNumber} - Occupied</span>
                    <button type="button">Release Slot</button>
                `;

                item.querySelector("button").addEventListener("click", function () {

                    occupied = occupied.filter(function (slot) {
                        return slot !== slotNumber;
                    });

                    if (selectedSlot === slotNumber) {
                        selectedSlot = null;
                        bookBtn.disabled = true;
                    }

                    updateDashboard();
                    displaySlots();
                    updateAdminDashboard();

                });

                adminBookingList.appendChild(item);
            });
        }
    }


    // 12. PARKING LOCATIONS DATA

    const locations = [
        {
            name: "City Center Parking",
            address: "Main City Center",
            available: 12
        },
        {
            name: "Shopping Mall Parking",
            address: "Shopping Mall Area",
            available: 18
        },
        {
            name: "Railway Station Parking",
            address: "Near Railway Station",
            available: 9
        },
        {
            name: "Bus Stand Parking",
            address: "Near Bus Stand",
            available: 15
        },
        {
            name: "Hospital Parking",
            address: "Near City Hospital",
            available: 7
        },
        {
            name: "Market Parking",
            address: "Main Market Road",
            available: 10
        }
    ];


    // 13. DISPLAY PARKING LOCATIONS

    function displayLocations(searchText = "") {

        if (!locationResults) return;

        locationResults.innerHTML = "";

        const filteredLocations = locations.filter(function (location) {

            return location.name.toLowerCase().includes(searchText.toLowerCase()) ||
                location.address.toLowerCase().includes(searchText.toLowerCase());

        });

        if (filteredLocations.length === 0) {

            locationResults.textContent = "No parking locations found.";
            return;
        }

        filteredLocations.forEach(function (location) {

            const card = document.createElement("div");

            card.className = "location-card";

            card.innerHTML = `
                <h3>📍 ${location.name}</h3>
                <p>${location.address}</p>
                <p>Available Slots: ${location.available}</p>
                <button type="button">Select Location</button>
            `;

            card.querySelector("button").addEventListener("click", function () {

                selectedLocationName = location.name;

                locationMessage.textContent =
                    "Selected Location: " + selectedLocationName;

                bookingMessage.textContent =
                    "Choose a parking slot at " + selectedLocationName;

                document.querySelector(".parking-dashboard")
                    .scrollIntoView({ behavior: "smooth" });

            });

            locationResults.appendChild(card);
        });
    }


    // 14. SEARCH PARKING LOCATIONS

    if (searchLocationBtn && locationSearch) {

        searchLocationBtn.addEventListener("click", function () {

            displayLocations(locationSearch.value.trim());

        });

        locationSearch.addEventListener("input", function () {

            displayLocations(locationSearch.value.trim());

        });

        displayLocations();
    }


    // 15. PARKING SLOT FILTER BUTTONS

    const showAllSlots = document.getElementById("showAllSlots");
    const showAvailableSlots = document.getElementById("showAvailableSlots");
    const showOccupiedSlots = document.getElementById("showOccupiedSlots");

    function setSlotFilter(filter) {

        currentSlotFilter = filter;

        document.querySelectorAll(".slot-filters button")
            .forEach(function (button) {
                button.classList.remove("active");
            });

        if (filter === "all" && showAllSlots) {
            showAllSlots.classList.add("active");
        }

        if (filter === "available" && showAvailableSlots) {
            showAvailableSlots.classList.add("active");
        }

        if (filter === "occupied" && showOccupiedSlots) {
            showOccupiedSlots.classList.add("active");
        }

        displaySlots();
    }

    if (showAllSlots) {
        showAllSlots.addEventListener("click", function () {
            setSlotFilter("all");
        });
    }

    if (showAvailableSlots) {
        showAvailableSlots.addEventListener("click", function () {
            setSlotFilter("available");
        });
    }

    if (showOccupiedSlots) {
        showOccupiedSlots.addEventListener("click", function () {
            setSlotFilter("occupied");
        });
    }

    setSlotFilter("all");


    // 16. CANCEL BOOKING

    if (cancelBookingBtn) {

        cancelBookingBtn.addEventListener("click", function () {

            if (lastBookedSlot === null || lastBookingID === null) {
                return;
            }

            const cancelledSlot = lastBookedSlot;
            const cancelledID = lastBookingID;

            occupied = occupied.filter(function (slot) {
                return slot !== cancelledSlot;
            });

            // Remove only the cancelled booking

            bookingHistory = bookingHistory.filter(function (booking) {
                return booking.id !== cancelledID;
            });

            localStorage.setItem(
                "parkSmartBookingHistory",
                JSON.stringify(bookingHistory)
            );

            bookingDetails.hidden = true;
            cancelBookingBtn.hidden = true;

            bookingMessage.textContent =
                "Booking Cancelled Successfully!";

            lastBookedSlot = null;
            lastBookingID = null;

            displaySlots();
            updateDashboard();
            updateAdminDashboard();
            displayBookingHistory();

        });
    }


    // 17. START PARKSMART

    bookBtn.disabled = true;

    displaySlots();
    updateAdminDashboard();
    displayBookingHistory();

});
