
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

    let bookingHistory = [];

    try {
        bookingHistory = JSON.parse(
            localStorage.getItem("parkSmartBookingHistory") || "[]"
        );

        if (!Array.isArray(bookingHistory)) {
            bookingHistory = [];
        }
    } catch (error) {
        bookingHistory = [];
    }


    // 5. QR CODE GENERATOR

    function generateQRCode(booking) {

        const qrData =
            "ParkSmart Booking Ticket\n" +
            "Booking ID: " + booking.id + "\n" +
            "Parking Slot: P" + booking.slot + "\n" +
            "Vehicle: " + (booking.vehicle || "Not specified") + "\n" +
            "Vehicle Number: " + (booking.vehicleNumber || "Not specified") + "\n" +
            "Location: " + booking.location + "\n" +
            "Duration: " + booking.hours + " Hours\n" +
            "Total Fee: Rs." + booking.fee + "\n" +
            "Status: Confirmed";

        const qrURL =
            "https://api.qrserver.com/v1/create-qr-code/" +
            "?size=200x200&data=" +
            encodeURIComponent(qrData);

        return `
            <div class="parksmart-qr-ticket">

                <h3>🎫 Your QR Booking Ticket</h3>

                <img
                    src="${qrURL}"
                    alt="ParkSmart QR Booking Ticket"
                    width="180"
                    height="180"
                >

                <p>Scan this QR code to view your booking details.</p>

                <div class="ticket-actions">

                    <button type="button" data-ticket-action="print">
                        🖨️ Print Ticket
                    </button>

                    <button type="button" data-ticket-action="pdf">
                        📄 Save as PDF
                    </button>

                </div>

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
                <p><b>Vehicle:</b> ${booking.vehicle || "Not specified"}</p>
                <p><b>Vehicle Number:</b> ${booking.vehicleNumber || "Not specified"}</p>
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

                    if (bookingMessage) {
                        bookingMessage.textContent =
                            "You selected Parking Slot P" + i;
                    }

                    if (bookBtn) {
                        bookBtn.disabled = false;
                    }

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


    // 10. BOOK PARKING SLOT

    if (bookBtn) {

        bookBtn.addEventListener("click", function () {

            if (selectedSlot === null) {
                alert("Please select a parking slot first!");
                return;
            }

            const vehicleType = document.getElementById("vehicleType");
            const vehicleNumberInput =
                document.getElementById("vehicleNumber");

            const selectedVehicle =
                vehicleType ? vehicleType.value : "";

            const vehicleNumber = vehicleNumberInput
                ? vehicleNumberInput.value.trim().toUpperCase()
                : "";

            if (!selectedVehicle) {
                alert("Please select your vehicle!");
                if (vehicleType) vehicleType.focus();
                return;
            }

            if (!vehicleNumber) {
                alert("Please enter your vehicle registration number!");
                if (vehicleNumberInput) vehicleNumberInput.focus();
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


            // SAVE BOOKING HISTORY

            bookingHistory.push(bookingRecord);

            localStorage.setItem(
                "parkSmartBookingHistory",
                JSON.stringify(bookingHistory)
            );

            displayBookingHistory();


            // MARK SLOT OCCUPIED

            if (!occupied.includes(bookedSlot)) {
                occupied.push(bookedSlot);
            }

            if (bookingMessage) {
                bookingMessage.textContent = "Booking Successful!";
            }


            // DISPLAY BOOKING RECEIPT AND QR CODE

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
    }


    // 11. PRINT TICKET / SAVE AS PDF

    document.addEventListener("click", function (event) {

        const ticketButton = event.target.closest("[data-ticket-action]");

        if (!ticketButton) return;

        const ticket = ticketButton.closest(".parksmart-qr-ticket");

        if (!ticket) return;

        document.querySelectorAll(".parksmart-qr-ticket")
            .forEach(function (item) {
                item.classList.remove("print-target");
            });

        ticket.classList.add("print-target");
        document.body.classList.add("printing-ticket");

        // Wait briefly for the QR image to load before printing.
        const qrImage = ticket.querySelector("img");

        function openPrintWindow() {
            window.print();
        }

        if (qrImage && !qrImage.complete) {
            qrImage.addEventListener("load", openPrintWindow, { once: true });
            qrImage.addEventListener("error", openPrintWindow, { once: true });

            // Fallback if the QR image takes too long.
            setTimeout(function () {
                if (document.body.classList.contains("printing-ticket")) {
                    openPrintWindow();
                }
            }, 2500);
        } else {
            openPrintWindow();
        }
    });

    window.addEventListener("afterprint", function () {
        document.body.classList.remove("printing-ticket");

        document.querySelectorAll(".parksmart-qr-ticket")
            .forEach(function (ticket) {
                ticket.classList.remove("print-target");
            });
    });


    // 12. ADMIN DASHBOARD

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

                        if (bookBtn) {
                            bookBtn.disabled = true;
                        }
                    }

                    updateDashboard();
                    displaySlots();
                    updateAdminDashboard();

                });

                adminBookingList.appendChild(item);
            });
        }
    }


    // 13. PARKING LOCATIONS DATA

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


    // 14. DISPLAY PARKING LOCATIONS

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

                if (locationMessage) {
                    locationMessage.textContent =
                        "Selected Location: " + selectedLocationName;
                }

                if (bookingMessage) {
                    bookingMessage.textContent =
                        "Choose a parking slot at " + selectedLocationName;
                }

                const dashboard =
                    document.querySelector(".parking-dashboard");

                if (dashboard) {
                    dashboard.scrollIntoView({ behavior: "smooth" });
                }
            });

            locationResults.appendChild(card);
        });
    }


    // 15. SEARCH PARKING LOCATIONS

    if (searchLocationBtn && locationSearch) {

        searchLocationBtn.addEventListener("click", function () {
            displayLocations(locationSearch.value.trim());
        });

        locationSearch.addEventListener("input", function () {
            displayLocations(locationSearch.value.trim());
        });

        displayLocations();
    }


    // 16. PARKING SLOT FILTER BUTTONS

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


    // 17. CANCEL BOOKING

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

            bookingHistory = bookingHistory.filter(function (booking) {
                return booking.id !== cancelledID;
            });

            localStorage.setItem(
                "parkSmartBookingHistory",
                JSON.stringify(bookingHistory)
            );

            if (bookingDetails) {
                bookingDetails.hidden = true;
            }

            cancelBookingBtn.hidden = true;

            if (bookingMessage) {
                bookingMessage.textContent =
                    "Booking Cancelled Successfully!";
            }

            lastBookedSlot = null;
            lastBookingID = null;

            displaySlots();
            updateDashboard();
            updateAdminDashboard();
            displayBookingHistory();

        });
    }


    // 18. START PARKSMART

    if (bookBtn) {
        bookBtn.disabled = true;
    }

    if (cancelBookingBtn) {
        cancelBookingBtn.hidden = true;
    }

    displaySlots();
    updateAdminDashboard();
    displayBookingHistory();

});

document.addEventListener("DOMContentLoaded", function () {

    // 1. LIGHT / DARK MODE

    const themeToggle = document.getElementById("themeToggle");

    function applyTheme(theme) {
        const isLight = theme === "light";

        document.body.classList.toggle("light-mode", isLight);

        if (themeToggle) {
            themeToggle.textContent = isLight
                ? "🌙 Dark Mode"
                : "☀️ Light Mode";
        }

        localStorage.setItem("parkSmartTheme", theme);
    }

    applyTheme(localStorage.getItem("parkSmartTheme") || "light");

    if (themeToggle) {
        themeToggle.addEventListener("click", function () {
            const newTheme = document.body.classList.contains("light-mode")
                ? "dark"
                : "light";

            applyTheme(newTheme);
        });
    }


    // 2. PARKING SETTINGS

    const totalSlots = 20;
    let occupied = [2, 5, 7, 9, 11, 14, 17, 19];
    let selectedSlot = null;
    let selectedLocationName = "City Center Parking";
    let currentSlotFilter = "all";

    let lastBookedSlot = null;
    let lastBookingID = null;


    // 3. HTML ELEMENTS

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

    let bookingHistory = [];

    try {
        bookingHistory = JSON.parse(
            localStorage.getItem("parkSmartBookingHistory") || "[]"
        );

        if (!Array.isArray(bookingHistory)) {
            bookingHistory = [];
        }
    } catch (error) {
        bookingHistory = [];
    }


    // 5. QR CODE GENERATOR

    function generateQRCode(booking) {

        const qrData =
            "ParkSmart Booking Ticket\n" +
            "Booking ID: " + booking.id + "\n" +
            "Parking Slot: P" + booking.slot + "\n" +
            "Vehicle: " + (booking.vehicle || "Not specified") + "\n" +
            "Vehicle Number: " + (booking.vehicleNumber || "Not specified") + "\n" +
            "Location: " + booking.location + "\n" +
            "Duration: " + booking.hours + " Hours\n" +
            "Total Fee: Rs." + booking.fee + "\n" +
            "Status: Confirmed";

        const qrURL =
            "https://api.qrserver.com/v1/create-qr-code/" +
            "?size=200x200&data=" +
            encodeURIComponent(qrData);

        return `
            <div class="parksmart-qr-ticket">
                <h3>🎫 Your QR Booking Ticket</h3>

                <img
                    src="${qrURL}"
                    alt="ParkSmart QR Booking Ticket"
                    width="180"
                    height="180"
                >

                <p>Scan this QR code to view your booking details.</p>

                <div class="ticket-actions">
                    <button type="button" data-ticket-action="print">
                        🖨️ Print Ticket
                    </button>

                    <button type="button" data-ticket-action="pdf">
                        📄 Save as PDF
                    </button>
                </div>
            </div>
        `;
    }


    // 6. DISPLAY BOOKING HISTORY

    function displayBookingHistory() {

        if (!bookingHistoryList) return;

        bookingHistoryList.innerHTML = "";

        if (bookingHistory.length === 0) {
            bookingHistoryList.innerHTML =
                '<p class="empty-history">No bookings yet. Book a parking slot to see your history.</p>';
            return;
        }

        bookingHistory.slice().reverse().forEach(function (booking) {

            const card = document.createElement("div");
            card.className = "history-card";

            card.innerHTML = `
                <h3>Booking Confirmed ✓</h3>
                <p><b>Booking ID:</b> ${booking.id}</p>
                <p><b>Parking Slot:</b> P${booking.slot}</p>
                <p><b>Vehicle:</b> ${booking.vehicle || "Not specified"}</p>
                <p><b>Vehicle Number:</b> ${booking.vehicleNumber || "Not specified"}</p>
                <p><b>Location:</b> ${booking.location}</p>
                <p><b>Duration:</b> ${booking.hours} Hours</p>
                <p><b>Total Fee:</b> ₹${booking.fee}</p>
                ${generateQRCode(booking)}
            `;

            bookingHistoryList.appendChild(card);
        });
    }


    // 7. UPDATE DASHBOARD COUNTS

    function updateDashboard() {

        if (totalCount) totalCount.textContent = totalSlots;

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

            if (currentSlotFilter === "available" && isOccupied) continue;
            if (currentSlotFilter === "occupied" && !isOccupied) continue;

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

                    if (bookingMessage) {
                        bookingMessage.textContent =
                            "You selected Parking Slot P" + i;
                    }

                    if (bookBtn) bookBtn.disabled = false;

                    displaySlots();
                });
            }

            parkingGrid.appendChild(slot);
        }

        updateDashboard();
    }


    // 9. PARKING FEE CALCULATOR

    function updateFee() {

        if (!durationSelect || !feeAmount) return;

        let hours = Number(durationSelect.value);

        if (!Number.isFinite(hours) || hours < 1) {
            hours = 1;
        }

        feeAmount.textContent = "Estimated Fee: ₹" + (hours * 30);
    }

    if (durationSelect) {
        durationSelect.addEventListener("input", updateFee);
        durationSelect.addEventListener("change", updateFee);
        updateFee();
    }


    // 10. BOOK PARKING SLOT

    if (bookBtn) {

        bookBtn.addEventListener("click", function () {

            if (selectedSlot === null) {
                alert("Please select a parking slot first!");
                return;
            }

            const vehicleType = document.getElementById("vehicleType");
            const vehicleNumberInput =
                document.getElementById("vehicleNumber");

            const selectedVehicle = vehicleType ? vehicleType.value : "";

            const vehicleNumber = vehicleNumberInput
                ? vehicleNumberInput.value.trim().toUpperCase()
                : "";

            if (!selectedVehicle) {
                alert("Please select your vehicle!");
                if (vehicleType) vehicleType.focus();
                return;
            }

            if (!vehicleNumber) {
                alert("Please enter your vehicle registration number!");
                if (vehicleNumberInput) vehicleNumberInput.focus();
                return;
            }

            const selectedHours = durationSelect
                ? Number(durationSelect.value)
                : 1;

            if (!Number.isFinite(selectedHours) ||
                selectedHours < 1 ||
                selectedHours > 24) {
                alert("Please enter a duration between 1 and 24 hours.");
                if (durationSelect) durationSelect.focus();
                return;
            }

            const bookedSlot = selectedSlot;
            const bookingID = "PS" + Date.now().toString().slice(-6);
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

            // SAVE BOOKING

            bookingHistory.push(bookingRecord);

            localStorage.setItem(
                "parkSmartBookingHistory",
                JSON.stringify(bookingHistory)
            );

            displayBookingHistory();

            // MARK SLOT OCCUPIED

            if (!occupied.includes(bookedSlot)) {
                occupied.push(bookedSlot);
            }

            if (bookingMessage) {
                bookingMessage.textContent = "Booking Successful!";
            }

            // SHOW RECEIPT AND QR CODE

            if (bookingDetails) {

                bookingDetails.hidden = false;
                bookingDetails.style.display = "block";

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
                cancelBookingBtn.style.display = "inline-block";
            }

            selectedSlot = null;
            bookBtn.disabled = true;

            displaySlots();
            updateAdminDashboard();
        });
    }


    // 11. PRINT TICKET / SAVE AS PDF

    let printFallback = null;

    document.addEventListener("click", function (event) {

        const ticketButton = event.target.closest("[data-ticket-action]");

        if (!ticketButton) return;

        const ticket = ticketButton.closest(".parksmart-qr-ticket");
        if (!ticket) return;

        document.querySelectorAll(".parksmart-qr-ticket")
            .forEach(function (item) {
                item.classList.remove("print-target");
            });

        ticket.classList.add("print-target");
        document.body.classList.add("printing-ticket");

        const qrImage = ticket.querySelector("img");

        function openPrintWindow() {
            window.print();
        }

        if (qrImage && !qrImage.complete) {

            qrImage.addEventListener("load", openPrintWindow, { once: true });
            qrImage.addEventListener("error", openPrintWindow, { once: true });

            printFallback = setTimeout(function () {
                if (document.body.classList.contains("printing-ticket")) {
                    openPrintWindow();
                }
            }, 2500);

        } else {
            openPrintWindow();
        }
    });

    window.addEventListener("afterprint", function () {

        if (printFallback) clearTimeout(printFallback);

        document.body.classList.remove("printing-ticket");

        document.querySelectorAll(".parksmart-qr-ticket")
            .forEach(function (ticket) {
                ticket.classList.remove("print-target");
            });
    });


    // 12. ADMIN DASHBOARD

    function updateAdminDashboard() {

        const adminTotal = document.getElementById("adminTotal");
        const adminAvailable = document.getElementById("adminAvailable");
        const adminOccupied = document.getElementById("adminOccupied");
        const adminBookingList = document.getElementById("adminBookingList");

        if (adminTotal) adminTotal.textContent = totalSlots;

        if (adminAvailable) {
            adminAvailable.textContent = totalSlots - occupied.length;
        }

        if (adminOccupied) adminOccupied.textContent = occupied.length;

        if (!adminBookingList) return;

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
                    if (bookBtn) bookBtn.disabled = true;
                }

                displaySlots();
                updateAdminDashboard();
            });

            adminBookingList.appendChild(item);
        });
    }


    // 13. PARKING LOCATIONS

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


    // 14. DISPLAY LOCATIONS

    function displayLocations(searchText = "") {

        if (!locationResults) return;

        locationResults.innerHTML = "";

        const filteredLocations = locations.filter(function (location) {

            return (
                location.name.toLowerCase().includes(searchText.toLowerCase()) ||
                location.address.toLowerCase().includes(searchText.toLowerCase())
            );
        });

        if (filteredLocations.length === 0) {
            locationResults.innerHTML =
                '<p class="empty-history">No parking locations found.</p>';
            return;
        }

        filteredLocations.forEach(function (location) {

            const card = document.createElement("div");
            card.className = "location-card";

            card.innerHTML = `
                <h3>📍 ${location.name}</h3>
                <p>${location.address}</p>
                <p>Available Slots: ${location.available}</p>
                <button type="button" class="location-btn">Select Location</button>
            `;

            card.querySelector("button").addEventListener("click", function () {

                selectedLocationName = location.name;

                if (locationMessage) {
                    locationMessage.textContent =
                        "Selected Location: " + selectedLocationName;
                }

                if (bookingMessage) {
                    bookingMessage.textContent =
                        "Choose a parking slot at " + selectedLocationName;
                }

                const dashboard = document.getElementById("parking");

                if (dashboard) {
                    dashboard.scrollIntoView({ behavior: "smooth" });
                }
            });

            locationResults.appendChild(card);
        });
    }


    // 15. LOCATION SEARCH

    if (searchLocationBtn && locationSearch) {

        searchLocationBtn.addEventListener("click", function () {
            displayLocations(locationSearch.value.trim());
        });

        locationSearch.addEventListener("input", function () {
            displayLocations(locationSearch.value.trim());
        });
    }

    displayLocations();


    // 16. PARKING SLOT FILTERS

    const showAllSlots = document.getElementById("showAllSlots");
    const showAvailableSlots = document.getElementById("showAvailableSlots");
    const showOccupiedSlots = document.getElementById("showOccupiedSlots");

    function setSlotFilter(filter) {

        currentSlotFilter = filter;

        document.querySelectorAll(".filter-buttons button")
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


    // 17. CANCEL LAST BOOKING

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

            bookingHistory = bookingHistory.filter(function (booking) {
                return booking.id !== cancelledID;
            });

            localStorage.setItem(
                "parkSmartBookingHistory",
                JSON.stringify(bookingHistory)
            );

            if (bookingDetails) {
                bookingDetails.hidden = true;
                bookingDetails.style.display = "none";
                bookingDetails.innerHTML = "";
            }

            cancelBookingBtn.hidden = true;
            cancelBookingBtn.style.display = "none";

            if (bookingMessage) {
                bookingMessage.textContent =
                    "Booking Cancelled Successfully!";
            }

            lastBookedSlot = null;
            lastBookingID = null;

            displaySlots();
            updateDashboard();
            updateAdminDashboard();
            displayBookingHistory();
        });
    }


    // 18. INITIALIZE PARKSMART

    if (bookBtn) bookBtn.disabled = true;

    if (cancelBookingBtn) {
        cancelBookingBtn.hidden = true;
        cancelBookingBtn.style.display = "none";
    }

    if (bookingDetails) {
        bookingDetails.hidden = true;
        bookingDetails.style.display = "none";
    }

    setSlotFilter("all");
    updateDashboard();
    updateAdminDashboard();
    displayBookingHistory();

});
