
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

    // SIX PARKING AREAS
    const parkingAreas = {
        "City Center Parking": {
            start: 1,
            end: 4
        },
        "Shopping Mall Parking": {
            start: 5,
            end: 8
        },
        "Railway Station Parking": {
            start: 9,
            end: 11
        },
        "Bus Stand Parking": {
            start: 12,
            end: 14
        },
        "Hospital Parking": {
            start: 15,
            end: 17
        },
        "Market Parking": {
            start: 18,
            end: 20
        }
    };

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

    const historyList = $("bookingHistoryList");
    const selectedLocationText = $("selectedLocation");
    const selectedSlotText = $("selectedSlotText");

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

    // GET CURRENT AREA SLOT RANGE
    function getCurrentArea() {
        return parkingAreas[selectedLocation];
    }

    function getCurrentAreaSlots() {
        const area = getCurrentArea();

        const slots = [];

        for (let i = area.start; i <= area.end; i++) {
            slots.push(i);
        }

        return slots;
    }

    // SELECT PARKING AREA
    function selectLocation(location) {

        if (!parkingAreas[location]) return;

        selectedLocation = location;
        selectedSlot = null;

        slotFilter = "all";

        if (selectedLocationText) {
            selectedLocationText.textContent = location;
        }

        if (selectedSlotText) {
            selectedSlotText.textContent =
                "Please select a parking slot.";
        }

        if (bookBtn) {
            bookBtn.disabled = true;
        }

        if (bookingDetails) {
            bookingDetails.hidden = true;
        }

        if (cancelBtn) {
            cancelBtn.hidden = true;
        }

        showMessage(
            `Showing slots for ${location}.`
        );

        setFilter("all");

        $("parking")?.scrollIntoView({
            behavior: "smooth"
        });
    }

    // MAKE INLINE HTML BUTTONS WORK WITH MODULE SCRIPT
    window.selectLocation = selectLocation;

    // BOOKING HISTORY
    function historyKey() {
        return currentUser
            ? `parkSmartBookingHistory_${currentUser.uid}`
            : null;
    }

    function loadHistory() {

        bookingHistory = [];

        const key = historyKey();

        if (key) {
            try {
                const saved = JSON.parse(
                    localStorage.getItem(key) || "[]"
                );

                bookingHistory = Array.isArray(saved)
                    ? saved
                    : [];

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

        localStorage.setItem(
            key,
            JSON.stringify(bookingHistory)
        );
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

                <img
                    src="${qrURL}"
                    alt="Booking QR Code"
                    width="180"
                    height="180"
                >

                <p>Scan to view your booking information.</p>

                <button
                    type="button"
                    data-ticket-action="print"
                >
                    🖨️ Print / Save Ticket
                </button>
            </div>
        `;
    }

    // BOOKING HISTORY DISPLAY
    function displayHistory() {

        if (!historyList) return;

        if (!currentUser) {
            historyList.innerHTML =
                "<p>Please login to view your bookings.</p>";
            return;
        }

        if (!bookingHistory.length) {
            historyList.innerHTML =
                "<p>No bookings yet.</p>";
            return;
        }

        historyList.innerHTML = "";

        [...bookingHistory].reverse().forEach(booking => {

            const card = document.createElement("article");

            card.className = "booking-history-item";

            card.innerHTML = `
                <h3>
                    ${booking.status === "cancelled"
                        ? "Booking Cancelled"
                        : "✓ Booking Confirmed"}
                </h3>

                <p><b>Booking ID:</b>
                    ${escapeHTML(booking.id)}
                </p>

                <p><b>Parking Slot:</b>
                    P${escapeHTML(booking.slot)}
                </p>

                <p><b>Vehicle:</b>
                    ${escapeHTML(booking.vehicle)}
                </p>

                <p><b>Vehicle Number:</b>
                    ${escapeHTML(booking.vehicleNumber)}
                </p>

                <p><b>Location:</b>
                    ${escapeHTML(booking.location)}
                </p>

                <p><b>Duration:</b>
                    ${escapeHTML(booking.hours)} Hours
                </p>

                <p><b>Fee:</b>
                    ₹${escapeHTML(booking.fee)}
                </p>

                <p><b>Status:</b>
                    ${escapeHTML(booking.status || "confirmed")}
                </p>

                ${booking.status === "cancelled"
                    ? ""
                    : createQR(booking)}
            `;

            historyList.appendChild(card);
        });
    }

    // DASHBOARD COUNTS FOR SELECTED AREA
    function updateDashboard() {

        const areaSlots = getCurrentAreaSlots();

        const areaOccupied = areaSlots.filter(slot =>
            occupiedSlots.includes(slot)
        );

        if (totalSlots) {
            totalSlots.textContent = areaSlots.length;
        }

        if (availableSlots) {
            availableSlots.textContent =
                areaSlots.length - areaOccupied.length;
        }

        if (occupiedCount) {
            occupiedCount.textContent = areaOccupied.length;
        }
    }

    // PARKING SLOT DISPLAY
    function displaySlots() {

        if (!parkingGrid) return;

        parkingGrid.innerHTML = "";

        const areaSlots = getCurrentAreaSlots();

        areaSlots.forEach(number => {

            const isOccupied = occupiedSlots.includes(number);

            if (slotFilter === "available" && isOccupied) return;
            if (slotFilter === "occupied" && !isOccupied) return;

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

                        showMessage(
                            "Please login with a verified email to book."
                        );

                        return;
                    }

                    selectedSlot = number;

                    if (selectedSlotText) {
                        selectedSlotText.textContent =
                            `Selected Parking Slot: P${number}`;
                    }

                    if (bookBtn) {
                        bookBtn.disabled = false;
                    }

                    showMessage(
                        `You selected Parking Slot P${number}.`
                    );

                    displaySlots();
                });
            }

            parkingGrid.appendChild(button);
        });

        updateDashboard();
    }

    // SLOT FILTERS
    function setFilter(filter) {

        slotFilter = filter;

        const filterButtons = [
            $("showAllSlots"),
            $("showAvailableSlots"),
            $("showOccupiedSlots")
        ];

        filterButtons.forEach(button => {
            button?.classList.remove("active");
        });

        const activeButton = {
            all: $("showAllSlots"),
            available: $("showAvailableSlots"),
            occupied: $("showOccupiedSlots")
        }[filter];

        activeButton?.classList.add("active");

        displaySlots();
    }

    $("showAllSlots")?.addEventListener(
        "click",
        () => setFilter("all")
    );

    $("showAvailableSlots")?.addEventListener(
        "click",
        () => setFilter("available")
    );

    $("showOccupiedSlots")?.addEventListener(
        "click",
        () => setFilter("occupied")
    );

    // FEE CALCULATOR
    function updateFee() {

        const hours = Number(duration?.value || 1);

        if (feeAmount) {
            feeAmount.textContent =
                hours * FEE_PER_HOUR;
        }
    }

    duration?.addEventListener("change", updateFee);

    updateFee();

    // BOOKING CONFIRMATION
    bookBtn?.addEventListener("click", async () => {

        if (selectedSlot === null) {
            showMessage("Please select a parking slot first.");
            return;
        }

        const user = auth.currentUser;

        if (!user || !user.emailVerified) {
            showMessage(
                "Please login with a verified email first."
            );
            return;
        }

        const vehicle = vehicleType?.value || "";

        const number =
            vehicleNumber?.value.trim().toUpperCase() || "";

        const hours = Number(duration?.value || 1);

        if (!vehicle || !number) {
            showMessage("Please enter your vehicle details.");
            return;
        }

        if (
            !Number.isInteger(hours) ||
            hours < 1 ||
            hours > 12
        ) {
            showMessage("Please select a valid duration.");
            return;
        }

        const slotNumber = selectedSlot;
        const bookingLocation = selectedLocation;
        const bookingID = "PS" + Date.now();
        const fee = hours * FEE_PER_HOUR;

        bookBtn.disabled = true;

        showMessage("Processing your booking...");

        try {

            const slotRef = doc(
                db,
                "parkingSlots",
                `p${slotNumber}`
            );

            await runTransaction(db, async transaction => {

                const snapshot = await transaction.get(slotRef);

                if (!snapshot.exists()) {
                    throw new Error(
                        "This parking slot is not configured in Firestore."
                    );
                }

                const data = snapshot.data();

                if (data.status !== "available") {
                    throw new Error(
                        "This slot is already booked. Please choose another."
                    );
                }

                transaction.update(slotRef, {
                    status: "booked",
                    slotNumber: slotNumber,
                    location: bookingLocation,
                    bookedBy: user.uid,
                    bookingId: bookingID,
                    bookedAt: serverTimestamp()
                });
            });

            const booking = {
                id: bookingID,
                slot: slotNumber,
                location: bookingLocation,
                vehicle: vehicle,
                vehicleNumber: number,
                hours: hours,
                fee: fee,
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

                    <p><b>Booking ID:</b>
                        ${escapeHTML(booking.id)}
                    </p>

                    <p><b>Parking Slot:</b>
                        P${booking.slot}
                    </p>

                    <p><b>Vehicle:</b>
                        ${escapeHTML(booking.vehicle)}
                    </p>

                    <p><b>Vehicle Number:</b>
                        ${escapeHTML(booking.vehicleNumber)}
                    </p>

                    <p><b>Location:</b>
                        ${escapeHTML(booking.location)}
                    </p>

                    <p><b>Duration:</b>
                        ${booking.hours} Hours
                    </p>

                    <p><b>Total Fee:</b>
                        ₹${booking.fee}
                    </p>

                    <p><b>Status:</b> Confirmed</p>

                    ${createQR(booking)}
                `;
            }

            if (cancelBtn) {
                cancelBtn.hidden = false;
                cancelBtn.disabled = false;
            }

            selectedSlot = null;

            if (selectedSlotText) {
                selectedSlotText.textContent =
                    "Please select a parking slot.";
            }

            showMessage("Booking successful!", "green");

            displaySlots();

        } catch (error) {

            console.error("Booking error:", error);

            showMessage(
                error.message || "Booking failed. Please try again.",
                "red"
            );

            selectedSlot = null;

            if (selectedSlotText) {
                selectedSlotText.textContent =
                    "Please select a parking slot.";
            }

            displaySlots();

        } finally {

            bookBtn.disabled = true;
        }
    });

    // CANCEL BOOKING
    cancelBtn?.addEventListener("click", async () => {

        const user = auth.currentUser;
        const booking = activeBooking;

        if (!user || !user.emailVerified || !booking) {
            showMessage("No active booking is available to cancel.");
            return;
        }

        if (!confirm("Are you sure you want to cancel this booking?")) {
            return;
        }

        cancelBtn.disabled = true;

        try {

            const slotRef = doc(
                db,
                "parkingSlots",
                `p${booking.slot}`
            );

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
                    throw new Error(
                        "You can only cancel your own active booking."
                    );
                }

                transaction.set(slotRef, {
                    slotNumber: booking.slot,
                    location: booking.location,
                    status: "available"
                });
            });

            booking.status = "cancelled";

            saveHistory();
            displayHistory();

            activeBooking = null;

            if (bookingDetails) {
                bookingDetails.hidden = true;
            }

            cancelBtn.hidden = true;

            showMessage(
                "Booking cancelled successfully.",
                "green"
            );

        } catch (error) {

            console.error("Cancellation error:", error);

            showMessage(
                error.message || "Unable to cancel booking.",
                "red"
            );

            cancelBtn.disabled = false;
        }
    });

    // PRINT / SAVE TICKET
    document.addEventListener("click", event => {

        const button = event.target.closest(
            "[data-ticket-action]"
        );

        if (!button) return;

        const ticket = button.closest(
            ".parksmart-qr-ticket"
        );

        if (!ticket) return;

        document.querySelectorAll(
            ".parksmart-qr-ticket"
        ).forEach(item => {
            item.classList.remove("print-target");
        });

        ticket.classList.add("print-target");

        document.body.classList.add("printing-ticket");

        const printTicket = () => window.print();

        const image = ticket.querySelector("img");

        if (image && !image.complete) {

            image.addEventListener(
                "load",
                printTicket,
                { once: true }
            );

            image.addEventListener(
                "error",
                printTicket,
                { once: true }
            );

        } else {

            printTicket();
        }
    });

    window.addEventListener("afterprint", () => {

        document.body.classList.remove("printing-ticket");

        document.querySelectorAll(
            ".parksmart-qr-ticket"
        ).forEach(ticket => {
            ticket.classList.remove("print-target");
        });
    });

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
                            data.slotNumber ||
                            parkingDoc.id.replace("p", "")
                        );

                        if (
                            Number.isInteger(number) &&
                            number >= 1 &&
                            number <= TOTAL_SLOTS
                        ) {
                            occupiedSlots.push(number);
                        }
                    }
                });

                occupiedSlots = [
                    ...new Set(occupiedSlots)
                ].sort((a, b) => a - b);

                if (
                    selectedSlot &&
                    occupiedSlots.includes(selectedSlot)
                ) {
                    selectedSlot = null;

                    if (selectedSlotText) {
                        selectedSlotText.textContent =
                            "Please select a parking slot.";
                    }

                    showMessage(
                        "That slot was just booked by another user."
                    );

                    if (bookBtn) {
                        bookBtn.disabled = true;
                    }
                }

                displaySlots();
            },

            error => {

                console.error("Firestore error:", error);

                showMessage(
                    "Unable to load parking availability. Please refresh."
                );
            }
        );
    }

    // INITIAL PAGE
    if (bookBtn) {
        bookBtn.disabled = true;
    }

    if (cancelBtn) {
        cancelBtn.hidden = true;
    }

    if (bookingDetails) {
        bookingDetails.hidden = true;
    }

    if (selectedLocationText) {
        selectedLocationText.textContent = selectedLocation;
    }

    displaySlots();
    updateDashboard();

    // AUTH STATE
    onAuthStateChanged(auth, user => {

        currentUser = user || null;
        selectedSlot = null;

        if (bookBtn) {
            bookBtn.disabled = true;
        }

        if (bookingDetails) {
            bookingDetails.hidden = true;
        }

        if (cancelBtn) {
            cancelBtn.hidden = true;
        }

        if (!user || !user.emailVerified) {

            if (unsubscribeSlots) {
                unsubscribeSlots();
                unsubscribeSlots = null;
            }

            occupiedSlots = [];

            displaySlots();

            if (user && !user.emailVerified) {

                showMessage(
                    "Please verify your email before booking."
                );

            } else {

                showMessage(
                    "Please login with a verified email to book parking."
                );
            }

            loadHistory();

            return;
        }

        loadHistory();

        startParkingListener();
    });

});
