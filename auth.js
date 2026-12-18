
import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", () => {

    const loginButton = document.getElementById("loginNavBtn");

    const userActions = document.querySelector(".nav-user-actions");

    if (!userActions) return;

    let welcomeText = document.getElementById("welcomeUser");

    if (!welcomeText) {
        welcomeText = document.createElement("span");
        welcomeText.id = "welcomeUser";
        userActions.prepend(welcomeText);
    }

    let logoutButton = document.getElementById("logoutBtn");

    if (!logoutButton) {
        logoutButton = document.createElement("button");
        logoutButton.id = "logoutBtn";
        logoutButton.type = "button";
        logoutButton.textContent = "Logout";
        userActions.appendChild(logoutButton);
    }

    function showGuest() {
        welcomeText.textContent = "";
        welcomeText.hidden = true;

        logoutButton.hidden = true;

        if (loginButton) {
            loginButton.hidden = false;
            loginButton.textContent = "Login / Signup";
            loginButton.onclick = () => {
                window.location.href = "login.html";
            };
        }
    }

    function showUser(user) {
        const displayName =
            user.displayName ||
            user.email?.split("@")[0] ||
            "User";

        welcomeText.textContent = `Welcome, ${displayName}`;
        welcomeText.hidden = false;

        logoutButton.hidden = false;

        if (loginButton) {
            loginButton.hidden = true;
        }

        if (!user.emailVerified) {
            welcomeText.textContent += " (Verify Email)";
        }
    }

    logoutButton.addEventListener("click", async () => {

        const confirmed = confirm(
            "Are you sure you want to logout?"
        );

        if (!confirmed) return;

        logoutButton.disabled = true;

        try {
            await signOut(auth);
            window.location.href = "login.html";

        } catch (error) {
            console.error("Logout error:", error);
            alert("Unable to logout. Please try again.");

        } finally {
            logoutButton.disabled = false;
        }
    });

    onAuthStateChanged(auth, user => {

        if (user) {
            showUser(user);
        } else {
            showGuest();
        }

    });

});
