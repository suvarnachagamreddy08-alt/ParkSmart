
import { auth, db } from "./firebase.js";

import {
    onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
    collection,
    doc,
    onSnapshot,
    runTransaction,
    serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

document.addEventListener("DOMContentLoaded", () => {

    // PARKING SETTINGS
    const TOTAL_SLOTS = 20;
    const FEE_PER_HOUR = 30;

    let currentUser = null;
    let occupiedSlots = [];
    let selectedSlot = null;
    let selectedLocation = "City Center Parking";
    let activeBooking = null;
    let bookingHistory = [];
    let slotFilter = "all";
    let unsubscribeSlots = null;

    // HTML ELEMENTS
    const $ = id => document.getElementById(id);

    const parkingGrid = $("parkingGrid");
    const totalSlots = $("totalSlots");
    const availableSlots = $("availableSlots");
    const occupiedCount = $("occupiedSlots");

    const bookBtn = $("bookBtn");
    const bookingMessage = $("bookingMessage");
    const bookingDetails = $("bookingDetails");
    const cancelBtn = $("cancelBookingBtn");

    const duration = $("duration");
    const feeAmount = $("feeAmount");
    const vehicleType = $("vehicleType");
    const vehicleNumber = $("vehicleNumber");

    const locationSearch = $("locationSearch");
    const locationResults = $("locationResults");
    const locationMessage = $("locationMessage");
    const searchLocationBtn = $("searchLocationBtn");

    const historyList = $("bookingHistoryList");
    const themeToggle = $("themeToggle");

    // SAFE TEXT
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    function showMessage(message, color = "") {
        if (!bookingMessage) return;
        bookingMessage.textContent = message;
        bookingMessage.style.color = color;
    }

    // THEME
    function applyTheme() {
        const theme = localStorage.getItem("parkSmartTheme") || "light";

        document.body.classList.toggle("dark-theme", theme === "dark");

        if (themeToggle) {
            themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
            themeToggle.title = theme === "dark" ? "Light Mode" : "Dark Mode";
        }
    }

    applyTheme();

    themeToggle?.addEventListener("click", () => {
        const isDark = document.body.classList.toggle("dark-theme");
        localStorage.setItem("parkSmartTheme", isDark ? "dark" : "light");
        applyTheme();
    });

    // BOOKING HISTORY
    function historyKey() {
        return currentUser ? `parkSmartBookingHistory_${currentUser.uid}` : null;
    }

    function loadHistory() {
        bookingHistory = [];

        const key = historyKey();

        if (key) {
            try {
                const saved = JSON.parse(localStorage.getItem(key) || "[]");
                bookingHistory = Array.isArray(saved) ? saved : [];
            } catch {
                bookingHistory = [];
            }
        }

        activeBooking = [...bookingHistory]
            .reverse()
            .find(item => item.status !== "cancelled") || null;

        displayHistory();
    }

    function saveHistory() {
        const key = historyKey();
        if (!key) return;

        localStorage.setItem(key, JSON.stringify(bookingHistory));
    }

    // QR TICKET
    function createQR(booking) {
        const qrData = [
            "ParkSmart Booking Ticket",
            `Booking ID: ${booking.id}`,
            `Slot: P${booking.slot}`,
            `Vehicle: ${booking.vehicle}`,
            `Vehicle Number: ${booking.vehicleNumber}`,
            `Location: ${booking.location}`,
            `Duration: ${booking.hours} Hours`,
            `Fee: Rs.${booking.fee}`,
            "Status: Confirmed"
        ].join("\n");

        const qrURL =
            "https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=" +
            encodeURIComponent(qrData);

        return `
            <div class="parksmart-qr-ticket">
                <h3>🎫 Your QR Booking Ticket</h3>
                <img src="${qrURL}" alt="Booking QR Code"
                     width="180" height="180">
                <p>Scan to view your booking information.</p>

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

    // BOOKING HISTORY DISPLAY
    function displayHistory() {
        if (!historyList) return;

        if (!currentUser) {
            historyList.innerHTML =
                '<p class="empty-history">Please login to view your bookings.</p>';
            return;
        }

        if (!bookingHistory.length) {
            historyList.innerHTML =
                '<p class="empty-history">No bookings yet.</p>';
            return;
        }

        historyList.innerHTML = "";

        [...bookingHistory].reverse().forEach(booking => {
            const card = document.createElement("article");
            card.className = "history-card";

            card.innerHTML = `
                <h3>${booking.status === "cancelled"
                    ? "Booking Cancelled"
                    : "✓ Booking Confirmed"}</h3>

                <p><b>Booking ID:</b> ${escapeHTML(booking.id)}</p>
                <p><b>Parking Slot:</b> P${escapeHTML(booking.slot)}</p>
                <p><b>Vehicle:</b> ${escapeHTML(booking.vehicle)}</p>
                <p><b>Vehicle Number:</b> ${escapeHTML(booking.vehicleNumber)}</p>
                <p><b>Location:</b> ${escapeHTML(booking.location)}</p>
                <p><b>Duration:</b> ${escapeHTML(booking.hours)} Hours</p>
                <p><b>Fee:</b> ₹${escapeHTML(booking.fee)}</p>
                <p><b>Status:</b> ${escapeHTML(booking.status || "confirmed")}</p>

                ${booking.status === "cancelled" ? "" : createQR(booking)}
            `;

            historyList.appendChild(card);
        });
    }

    // DASHBOARD COUNTS
    function updateDashboard() {
        if (totalSlots) totalSlots.textContent = TOTAL_SLOTS;

        if (availableSlots) {
            availableSlots.textContent =
                TOTAL_SLOTS - occupiedSlots.length;
        }

        if (occupiedCount) {
            occupiedCount.textContent = occupiedSlots.length;
        }
    }

    // PARKING SLOT DISPLAY
    function displaySlots() {
        if (!parkingGrid) return;

        parkingGrid.innerHTML = "";

        for (let number = 1; number <= TOTAL_SLOTS; number++) {
            const isOccupied = occupiedSlots.includes(number);

            if (slotFilter === "available" && isOccupied) continue;
            if (slotFilter === "occupied" && !isOccupied) continue;

            const button = document.createElement("button");
            button.type = "button";
            button.className = "slot";

            if (isOccupied) {
                button.classList.add("occupied");
                button.textContent = `P${number} 🔴`;
                button.disabled = true;
            } else {
                button.classList.add("available");
                button.textContent = `P${number} 🟢`;

                if (selectedSlot === number) {
                    button.classList.add("selected");
                    button.textContent = `P${number} 🔵`;
                }

                button.addEventListener("click", () => {
                    if (!currentUser || !currentUser.emailVerified) {
                        showMessage("Please login with a verified email to book.");
                        return;
                    }

                    selectedSlot = number;

                    const selectedText = $("selectedSlotText");
                    if (selectedText) {
                        selectedText.textContent = `Selected Parking Slot: P${number}`;
                    }

                    if (bookBtn) bookBtn.disabled = false;

                    showMessage(`You selected Parking Slot P${number}.`);
                    displaySlots();
                });
            }

            parkingGrid.appendChild(button);
        }

        updateDashboard();
    }

    // SLOT FILTERS
    function setFilter(filter) {
        slotFilter = filter;

        document.querySelectorAll(".slot-filters button").forEach(button => {
            button.classList.remove("active");
        });

        const activeButton = {
            all: $("showAllSlots"),
            available: $("showAvailableSlots"),
            occupied: $("showOccupiedSlots")
        }[filter];

        activeButton?.classList.add("active");
        displaySlots();
    }

    $("showAllSlots")?.addEventListener("click", () => setFilter("all"));
    $("showAvailableSlots")?.addEventListener("click", () => setFilter("available"));
    $("showOccupiedSlots")?.addEventListener("click", () => setFilter("occupied"));

    // FEE CALCULATOR
    function updateFee() {
        const hours = Number(duration?.value || 1);
        if (feeAmount) {
            feeAmount.textContent = `₹${hours * FEE_PER_HOUR}`;
        }
    }

    duration?.addEventListener("change", updateFee);
    updateFee();

    // LOCATION SEARCH AND SELECTION
    function setupLocations() {
        if (!locationResults) return;

        const cards = [...locationResults.querySelectorAll(".location-card")];

        cards.forEach(card => {
            if (card.querySelector("button")) return;

            const button = document.createElement("button");
            button.type = "button";
            button.className = "location-select-btn";
            button.textContent = "Select Location";

            button.addEventListener("click", () => {
                const heading = card.querySelector("h3");
                selectedLocation = heading
                    ? heading.textContent.trim()
                    : "City Center Parking";

                if (locationMessage) {
                    locationMessage.textContent =
                        `Selected Location: ${selectedLocation}`;
                }

                showMessage(`Choose a parking slot at ${selectedLocation}.`);

                document.querySelector(".parking-dashboard")
                    ?.scrollIntoView({ behavior: "smooth" });
            });

            card.appendChild(button);
        });
    }

    function filterLocations() {
        if (!locationResults) return;

        const query = (locationSearch?.value || "").trim().toLowerCase();
        let visible = 0;

        locationResults.querySelectorAll(".location-card").forEach(card => {
            const matches = card.textContent.toLowerCase().includes(query);
            card.hidden = !matches;
            if (matches) visible++;
        });

        if (locationMessage && query && visible === 0) {
            locationMessage.textContent = "No matching locations found.";
        } else if (locationMessage && query) {
            locationMessage.textContent = `${visible} location(s) found.`;
        } else if (locationMessage) {
            locationMessage.textContent = "";
        }
    }

    setupLocations();

    searchLocationBtn?.addEventListener("click", filterLocations);
    locationSearch?.addEventListener("input", filterLocations);

    // BOOKING CONFIRMATION
    bookBtn?.addEventListener("click", async () => {
        if (selectedSlot === null) {
            showMessage("Please select a parking slot first.");
            return;
        }

        const user = auth.currentUser;

        if (!user || !user.emailVerified) {
            showMessage("Please login with a verified email first.");
            return;
        }

        const vehicle = vehicleType?.value || "";
        const number = vehicleNumber?.value.trim().toUpperCase() || "";
        const hours = Number(duration?.value || 1);

        if (!vehicle || !number) {
            showMessage("Please enter your vehicle details.");
            return;
        }

        if (!Number.isInteger(hours) || hours < 1 || hours > 12) {
            showMessage("Please select a valid duration.");
            return;
        }

        const slotNumber = selectedSlot;
        const bookingID = "PS" + Date.now();
        const fee = hours * FEE_PER_HOUR;

        bookBtn.disabled = true;
        showMessage("Processing your booking...");

        try {
            const slotRef = doc(db, "parkingSlots", `p${slotNumber}`);

            await runTransaction(db, async transaction => {
                const snapshot = await transaction.get(slotRef);

                if (!snapshot.exists()) {
                    throw new Error("This parking slot is not configured in Firestore.");
                }

                const data = snapshot.data();

                if (data.status !== "available") {
                    throw new Error("This slot is already booked. Please choose another.");
                }

                transaction.update(slotRef, {
                    status: "booked",
                    slotNumber,
                    bookedBy: user.uid,
                    bookingId: bookingID,
                    bookedAt: serverTimestamp()
                });
            });

            const booking = {
                id: bookingID,
                slot: slotNumber,
                location: selectedLocation,
                vehicle,
                vehicleNumber: number,
                hours,
                fee,
                status: "confirmed",
                createdAt: new Date().toISOString()
            };

            bookingHistory.push(booking);
            activeBooking = booking;

            saveHistory();
            displayHistory();

            if (bookingDetails) {
                bookingDetails.hidden = false;
                bookingDetails.innerHTML = `
                    <h3>✓ Booking Confirmed!</h3>
                    <p><b>Booking ID:</b> ${escapeHTML(booking.id)}</p>
                    <p><b>Parking Slot:</b> P${booking.slot}</p>
                    <p><b>Vehicle:</b> ${escapeHTML(booking.vehicle)}</p>
                    <p><b>Vehicle Number:</b> ${escapeHTML(booking.vehicleNumber)}</p>
                    <p><b>Location:</b> ${escapeHTML(booking.location)}</p>
                    <p><b>Duration:</b> ${booking.hours} Hours</p>
                    <p><b>Total Fee:</b> ₹${booking.fee}</p>
                    <p><b>Status:</b> Confirmed</p>
                    ${createQR(booking)}
                    <button id="cancelBookingBtn" class="cancel-booking-btn"
                        type="button">Cancel Booking</button>
                `;
            }

            selectedSlot = null;
            showMessage("Booking successful!", "green");
            displaySlots();

        } catch (error) {
            console.error("Booking error:", error);
            showMessage(error.message || "Booking failed. Please try again.", "red");
            selectedSlot = null;
            displaySlots();
        } finally {
            bookBtn.disabled = true;
        }
    });

    // CANCEL OWN BOOKING
    bookingDetails?.addEventListener("click", async event => {
        if (event.target.id !== "cancelBookingBtn") return;

        const user = auth.currentUser;
        const booking = activeBooking;

        if (!user || !user.emailVerified || !booking) {
            showMessage("No active booking is available to cancel.");
            return;
        }

        if (!confirm("Are you sure you want to cancel this booking?")) return;

        const button = event.target;
        button.disabled = true;

        try {
            const slotRef = doc(db, "parkingSlots", `p${booking.slot}`);

            await runTransaction(db, async transaction => {
                const snapshot = await transaction.get(slotRef);

                if (!snapshot.exists()) {
                    throw new Error("Parking slot does not exist.");
                }

                const data = snapshot.data();

                if (
                    data.status !== "booked" ||
                    data.bookedBy !== user.uid ||
                    data.bookingId !== booking.id
                ) {
                    throw new Error("You can only cancel your own active booking.");
                }

                transaction.set(slotRef, {
                    slotNumber: booking.slot,
                    status: "available"
                });
            });

            booking.status = "cancelled";
            saveHistory();
            displayHistory();

            activeBooking = null;
            bookingDetails.hidden = true;
            showMessage("Booking cancelled successfully.", "green");

        } catch (error) {
            console.error("Cancellation error:", error);
            showMessage(error.message || "Unable to cancel booking.", "red");
            button.disabled = false;
        }
    });

    // PRINT / SAVE QR TICKET
    document.addEventListener("click", event => {
        const button = event.target.closest("[data-ticket-action]");
        if (!button) return;

        const ticket = button.closest(".parksmart-qr-ticket");
        if (!ticket) return;

        document.querySelectorAll(".parksmart-qr-ticket").forEach(item => {
            item.classList.remove("print-target");
        });

        ticket.classList.add("print-target");
        document.body.classList.add("printing-ticket");

        const printTicket = () => window.print();
        const image = ticket.querySelector("img");

        if (image && !image.complete) {
            image.addEventListener("load", printTicket, { once: true });
            image.addEventListener("error", printTicket, { once: true });
        } else {
            printTicket();
        }
    });

    window.addEventListener("afterprint", () => {
        document.body.classList.remove("printing-ticket");

        document.querySelectorAll(".parksmart-qr-ticket").forEach(ticket => {
            ticket.classList.remove("print-target");
        });
    });

    // ADMIN OVERVIEW
    function updateAdmin() {
        const list = $("adminBookingList");
        if (!list) return;

        list.innerHTML = "";

        if (!occupiedSlots.length) {
            list.innerHTML = "<p>No occupied parking slots.</p>";
            return;
        }

        occupiedSlots.forEach(number => {
            const item = document.createElement("div");
            item.className = "admin-slot";
            item.textContent = `Parking Slot P${number} - Occupied`;
            list.appendChild(item);
        });
    }

    // REAL-TIME FIRESTORE SLOT UPDATES
    function startParkingListener() {
        if (unsubscribeSlots) {
            unsubscribeSlots();
            unsubscribeSlots = null;
        }

        unsubscribeSlots = onSnapshot(
            collection(db, "parkingSlots"),
            snapshot => {
                occupiedSlots = [];

                snapshot.forEach(parkingDoc => {
                    const data = parkingDoc.data();

                    if (data.status === "booked") {
                        const number = Number(
                            data.slotNumber || parkingDoc.id.replace("p", "")
                        );

                        if (Number.isInteger(number) &&
                            number >= 1 && number <= TOTAL_SLOTS) {
                            occupiedSlots.push(number);
                        }
                    }
                });

                occupiedSlots = [...new Set(occupiedSlots)].sort((a, b) => a - b);

                if (selectedSlot && occupiedSlots.includes(selectedSlot)) {
                    selectedSlot = null;
                    showMessage("That slot was just booked by another user.");
                }

                displaySlots();
                updateAdmin();
            },
            error => {
                console.error("Firestore error:", error);
                showMessage("Unable to load parking availability. Please refresh.");
            }
        );
    }

    // INITIAL PAGE
    if (bookBtn) bookBtn.disabled = true;
    if (cancelBtn) cancelBtn.hidden = true;

    displaySlots();
    updateDashboard();
    updateAdmin();

    // AUTH STATE
    onAuthStateChanged(auth, user => {
        currentUser = user || null;
        selectedSlot = null;

        if (bookBtn) bookBtn.disabled = true;

        if (bookingDetails) bookingDetails.hidden = true;

        if (!user || !user.emailVerified) {
            if (unsubscribeSlots) {
                unsubscribeSlots();
                unsubscribeSlots = null;
            }

            occupiedSlots = [];
            displaySlots();
            updateAdmin();

            if (user && !user.emailVerified) {
                showMessage("Please verify your email before booking.");
            } else {
                showMessage("Please login with a verified email to book parking.");
            }

            loadHistory();
            return;
        }

        loadHistory();
        startParkingListener();
    });

});
