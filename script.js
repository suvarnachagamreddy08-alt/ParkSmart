
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";
import { auth, db } from "./firebase.js";

import {
    collection,
    doc,
    onSnapshot,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

document.addEventListener("DOMContentLoaded", function () {

    // 1. PARKING SYSTEM SETTINGS

    const totalSlots = 20;
    const feePerHour = 30;

    let occupied = [];
    let parkingUnsubscribe = null;
    let selectedSlot = null;
    let selectedLocationName = "City Center Parking";
    let currentSlotFilter = "all";
    let currentUser = null;

    let lastBookedSlot = null;
    let lastBookingID = null;

    let bookingHistory = [];

    // 2. HTML ELEMENTS

    const themeToggle = document.getElementById("themeToggle");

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

    // 3. SAFE HTML TEXT

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, function (character) {
            return {
                "&": "&amp;",
                "<": "&lt;",
                ">": "&gt;",
                '"': "&quot;",
                "'": "&#39;"
            }[character];
        });
    }

    // 4. DARK / LIGHT MODE

    if (themeToggle) {

        if (localStorage.getItem("parkSmartTheme") === "light") {
            document.body.classList.add("light-mode");
            themeToggle.textContent = "🌙 Dark Mode";
        }

        themeToggle.addEventListener("click", function () {

            document.body.classList.toggle("light-mode");

            const isLight =
                document.body.classList.contains("light-mode");

            themeToggle.textContent =
                isLight ? "🌙 Dark Mode" : "☀️ Light Mode";

            localStorage.setItem(
                "parkSmartTheme",
                isLight ? "light" : "dark"
            );
        });
    }

    // 5. USER-SPECIFIC LOCAL BOOKING HISTORY

    function getHistoryKey() {
        return currentUser
            ? "parkSmartBookingHistory_" + currentUser.uid
            : null;
    }

    function loadBookingHistory() {

        bookingHistory = [];

        const key = getHistoryKey();

        if (!key) {
            displayBookingHistory();
            return;
        }

        try {
            bookingHistory = JSON.parse(
                localStorage.getItem(key) || "[]"
            );

            if (!Array.isArray(bookingHistory)) {
                bookingHistory = [];
            }

        } catch (error) {
            bookingHistory = [];
        }

        displayBookingHistory();
    }

    function saveBookingHistory() {

        const key = getHistoryKey();

        if (!key) return;

        localStorage.setItem(
            key,
            JSON.stringify(bookingHistory)
        );
    }

    // 6. QR CODE GENERATOR

    function generateQRCode(booking) {

        const qrData =
            "ParkSmart Booking Ticket\n" +
            "Booking ID: " + booking.id + "\n" +
            "Parking Slot: P" + booking.slot + "\n" +
            "Vehicle: " + booking.vehicle + "\n" +
            "Vehicle Number: " + booking.vehicleNumber + "\n" +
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

                <img src="${qrURL}"
                     alt="ParkSmart QR Booking Ticket"
                     width="180"
                     height="180">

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

    // 7. DISPLAY BOOKING HISTORY

    function displayBookingHistory() {

        if (!bookingHistoryList) return;

        bookingHistoryList.innerHTML = "";

        if (!currentUser) {
            bookingHistoryList.innerHTML =
                "<p>Please login to view your booking history.</p>";
            return;
        }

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

                <p><b>Booking ID:</b> ${escapeHTML(booking.id)}</p>
                <p><b>Parking Slot:</b> P${escapeHTML(booking.slot)}</p>
                <p><b>Vehicle:</b> ${escapeHTML(booking.vehicle)}</p>
                <p><b>Vehicle Number:</b> ${escapeHTML(booking.vehicleNumber)}</p>
                <p><b>Location:</b> ${escapeHTML(booking.location)}</p>
                <p><b>Duration:</b> ${escapeHTML(booking.hours)} Hours</p>
                <p><b>Total Fee:</b> ₹${escapeHTML(booking.fee)}</p>

                ${generateQRCode(booking)}
            `;

            bookingHistoryList.appendChild(card);
        });
    }

    // 8. UPDATE DASHBOARD

    function updateDashboard() {

        if (totalCount) {
            totalCount.textContent = totalSlots;
        }

        if (availableCount) {
            availableCount.textContent =
                totalSlots - occupied.length;
        }

        if (occupiedCount) {
            occupiedCount.textContent = occupied.length;
        }
    }

    // 9. DISPLAY PARKING SLOTS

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

                if (selectedSlot === i) {
                    selectedSlot = null;
                    if (bookBtn) bookBtn.disabled = true;
                }

            } else {

                slot.classList.add("available");
                slot.textContent = "P" + i + " 🟢";

                if (selectedSlot === i) {
                    slot.classList.add("selected");
                    slot.textContent = "P" + i + " 🔵";
                }

                slot.addEventListener("click", function () {

                    if (!currentUser || !currentUser.emailVerified) {
                        alert("Please login with your verified email first!");
                        return;
                    }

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

    // 10. PARKING FEE CALCULATOR

    if (durationSelect && feeAmount) {

        durationSelect.addEventListener("change", function () {

            const hours = Number(durationSelect.value);
            const fee = hours * feePerHour;

            feeAmount.textContent =
                "Estimated Fee: ₹" + fee;
        });
    }

    // 11. BOOK PARKING SLOT - FIRESTORE TRANSACTION

    if (bookBtn) {

        bookBtn.addEventListener("click", async function () {

            if (selectedSlot === null) {
                alert("Please select a parking slot first!");
                return;
            }

            const user = auth.currentUser;

            if (!user || !user.emailVerified) {
                alert("Please login with your verified email first!");
                return;
            }

            const vehicleType =
                document.getElementById("vehicleType");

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

            if (!Number.isFinite(selectedHours) ||
                selectedHours < 1) {
                alert("Please select a valid parking duration.");
                return;
            }

            const totalFee = selectedHours * feePerHour;

            bookBtn.disabled = true;

            if (bookingMessage) {
                bookingMessage.textContent =
                    "Processing your booking...";
            }

            try {

                const slotRef = doc(
                    db,
                    "parkingSlots",
                    "p" + bookedSlot
                );

                await runTransaction(db, async function (transaction) {

                    const slotSnapshot =
                        await transaction.get(slotRef);

                    if (!slotSnapshot.exists()) {
                        throw new Error("Parking slot does not exist.");
                    }

                    const slotData = slotSnapshot.data();

                    if (slotData.status !== "available") {
                        throw new Error(
                            "This slot is already booked. Please select another slot."
                        );
                    }

                    transaction.update(slotRef, {
                        status: "booked",
                        bookedBy: user.uid,
                        bookingId: bookingID,
                        bookedAt: serverTimestamp()
                    });
                });

                const bookingRecord = {
                    id: bookingID,
                    slot: bookedSlot,
                    location: selectedLocationName,
                    vehicle: selectedVehicle,
                    vehicleNumber: vehicleNumber,
                    hours: selectedHours,
                    fee: totalFee
                };

                lastBookedSlot = bookedSlot;
                lastBookingID = bookingID;

                bookingHistory.push(bookingRecord);
                saveBookingHistory();
                displayBookingHistory();

                if (bookingMessage) {
                    bookingMessage.textContent =
                        "Booking Successful!";
                }

                if (bookingDetails) {

                    bookingDetails.hidden = false;

                    bookingDetails.innerHTML = `
                        <h3>✓ Booking Confirmed!</h3>

                        <p><b>Booking ID:</b> ${escapeHTML(bookingID)}</p>
                        <p><b>Parking Slot:</b> P${bookedSlot}</p>
                        <p><b>Vehicle:</b> ${escapeHTML(selectedVehicle)}</p>
                        <p><b>Vehicle Number:</b> ${escapeHTML(vehicleNumber)}</p>
                        <p><b>Location:</b> ${escapeHTML(selectedLocationName)}</p>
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

                displaySlots();
                updateAdminDashboard();

            } catch (error) {

                console.error("Booking error:", error);

                if (bookingMessage) {
                    bookingMessage.textContent =
                        error.message || "Booking failed. Please try again.";
                }

                alert(
                    error.message ||
                    "Unable to complete booking. Please try again."
                );

                selectedSlot = null;
                displaySlots();

            } finally {

                if (bookBtn) {
                    bookBtn.disabled = true;
                }
            }
        });
    }

    // 12. PRINT TICKET / SAVE AS PDF

    document.addEventListener("click", function (event) {

        const ticketButton =
            event.target.closest("[data-ticket-action]");

        if (!ticketButton) return;

        const ticket =
            ticketButton.closest(".parksmart-qr-ticket");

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

            qrImage.addEventListener(
                "load",
                openPrintWindow,
                { once: true }
            );

            qrImage.addEventListener(
                "error",
                openPrintWindow,
                { once: true }
            );

            setTimeout(function () {
                if (
                    document.body.classList.contains("printing-ticket")
                ) {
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

    // 13. ADMIN DASHBOARD - SAFE DISPLAY ONLY

    function updateAdminDashboard() {

        const adminTotal = document.getElementById("adminTotal");
        const adminAvailable = document.getElementById("adminAvailable");
        const adminOccupied = document.getElementById("adminOccupied");
        const adminBookingList = document.getElementById("adminBookingList");

        if (adminTotal) {
            adminTotal.textContent = totalSlots;
        }

        if (adminAvailable) {
            adminAvailable.textContent =
                totalSlots - occupied.length;
        }

        if (adminOccupied) {
            adminOccupied.textContent = occupied.length;
        }

        if (adminBookingList) {

            adminBookingList.innerHTML = "";

            if (occupied.length === 0) {
                adminBookingList.innerHTML =
                    "<p>No occupied parking slots.</p>";
                return;
            }

            occupied.forEach(function (slotNumber) {

                const item = document.createElement("div");
                item.className = "admin-slot";

                item.innerHTML = `
                    <span>
                        Parking Slot P${slotNumber} - Occupied
                    </span>
                    <button type="button" disabled
                        title="Admin permissions need secure setup">
                        Release Slot
                    </button>
                `;

                adminBookingList.appendChild(item);
            });
        }
    }

    // 14. PARKING LOCATIONS DATA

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

    // 15. DISPLAY PARKING LOCATIONS

    function displayLocations(searchText = "") {

        if (!locationResults) return;

        locationResults.innerHTML = "";

        const filteredLocations = locations.filter(function (location) {

            return (
                location.name.toLowerCase().includes(
                    searchText.toLowerCase()
                ) ||
                location.address.toLowerCase().includes(
                    searchText.toLowerCase()
                )
            );
        });

        if (filteredLocations.length === 0) {
            locationResults.textContent =
                "No parking locations found.";
            return;
        }

        filteredLocations.forEach(function (location) {

            const card = document.createElement("div");
            card.className = "location-card";

            card.innerHTML = `
                <h3>📍 ${escapeHTML(location.name)}</h3>
                <p>${escapeHTML(location.address)}</p>
                <p>Available Slots: ${location.available}</p>
                <button type="button">Select Location</button>
            `;

            card.querySelector("button")
                .addEventListener("click", function () {

                    selectedLocationName = location.name;

                    if (locationMessage) {
                        locationMessage.textContent =
                            "Selected Location: " +
                            selectedLocationName;
                    }

                    if (bookingMessage) {
                        bookingMessage.textContent =
                            "Choose a parking slot at " +
                            selectedLocationName;
                    }

                    const dashboard =
                        document.querySelector(".parking-dashboard");

                    if (dashboard) {
                        dashboard.scrollIntoView({
                            behavior: "smooth"
                        });
                    }
                });

            locationResults.appendChild(card);
        });
    }

    // 16. SEARCH PARKING LOCATIONS

    if (searchLocationBtn && locationSearch) {

        searchLocationBtn.addEventListener("click", function () {
            displayLocations(locationSearch.value.trim());
        });

        locationSearch.addEventListener("input", function () {
            displayLocations(locationSearch.value.trim());
        });

        displayLocations();
    }

    // 17. PARKING SLOT FILTERS

    const showAllSlots =
        document.getElementById("showAllSlots");

    const showAvailableSlots =
        document.getElementById("showAvailableSlots");

    const showOccupiedSlots =
        document.getElementById("showOccupiedSlots");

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

    // 18. CANCEL OWN BOOKING - FIRESTORE

    if (cancelBookingBtn) {

        cancelBookingBtn.addEventListener("click", async function () {

            const user = auth.currentUser;

            if (
                !user ||
                !user.emailVerified ||
                lastBookedSlot === null ||
                lastBookingID === null
            ) {
                alert("No active booking is available to cancel.");
                return;
            }

            const cancelledSlot = lastBookedSlot;
            const cancelledID = lastBookingID;

            cancelBookingBtn.disabled = true;

            if (bookingMessage) {
                bookingMessage.textContent =
                    "Cancelling your booking...";
            }

            try {

                const slotRef = doc(
                    db,
                    "parkingSlots",
                    "p" + cancelledSlot
                );

                await runTransaction(db, async function (transaction) {

                    const slotSnapshot =
                        await transaction.get(slotRef);

                    if (!slotSnapshot.exists()) {
                        throw new Error("Parking slot does not exist.");
                    }

                    const slotData = slotSnapshot.data();

                    if (
                        slotData.status !== "booked" ||
                        slotData.bookedBy !== user.uid ||
                        slotData.bookingId !== cancelledID
                    ) {
                        throw new Error(
                            "You can only cancel your own active booking."
                        );
                    }

                    // Replace the document with only these two fields.
                    // This matches the current Firestore cancellation rule.
                    transaction.set(slotRef, {
                        slotNumber: cancelledSlot,
                        status: "available"
                    });
                });

                bookingHistory = bookingHistory.filter(
                    function (booking) {
                        return booking.id !== cancelledID;
                    }
                );

                saveBookingHistory();
                displayBookingHistory();

                lastBookedSlot = null;
                lastBookingID = null;

                if (bookingDetails) {
                    bookingDetails.hidden = true;
                }

                cancelBookingBtn.hidden = true;

                if (bookingMessage) {
                    bookingMessage.textContent =
                        "Booking Cancelled Successfully!";
                }

                selectedSlot = null;

                displaySlots();
                updateDashboard();
                updateAdminDashboard();

            } catch (error) {

                console.error("Cancellation error:", error);

                if (bookingMessage) {
                    bookingMessage.textContent =
                        error.message || "Cancellation failed.";
                }

                alert(
                    error.message ||
                    "Unable to cancel booking. Please try again."
                );

            } finally {

                cancelBookingBtn.disabled = false;
            }
        });
    }

    // 19. INITIAL PAGE SETUP

    if (bookBtn) {
        bookBtn.disabled = true;
    }

    if (cancelBookingBtn) {
        cancelBookingBtn.hidden = true;
    }

    displaySlots();
    updateAdminDashboard();
    displayBookingHistory();

    // 20. FIREBASE LOGIN + SINGLE REAL-TIME LISTENER

    onAuthStateChanged(auth, function (user) {

        if (parkingUnsubscribe) {
            parkingUnsubscribe();
            parkingUnsubscribe = null;
        }

        currentUser = user || null;

        selectedSlot = null;
        lastBookedSlot = null;
        lastBookingID = null;

        if (bookBtn) {
            bookBtn.disabled = true;
        }

        if (cancelBookingBtn) {
            cancelBookingBtn.hidden = true;
        }

        if (bookingDetails) {
            bookingDetails.hidden = true;
        }

        loadBookingHistory();

        if (!user || !user.emailVerified) {

            occupied = [];

            displaySlots();
            updateAdminDashboard();

            if (bookingMessage) {
                bookingMessage.textContent =
                    "Please login with your verified email to book parking.";
            }

            return;
        }

        parkingUnsubscribe = onSnapshot(
            collection(db, "parkingSlots"),

            function (snapshot) {

                occupied = [];

                snapshot.forEach(function (parkingDoc) {

                    const slotData = parkingDoc.data();

                    if (slotData.status === "booked") {
                        occupied.push(
                            Number(slotData.slotNumber)
                        );
                    }
                });

                displaySlots();
                updateAdminDashboard();
            },

            function (error) {

                console.error("Firestore parking error:", error);

                if (bookingMessage) {
                    bookingMessage.textContent =
                        "Unable to load parking updates. Please try again.";
                }
            }
        );
    });

});
