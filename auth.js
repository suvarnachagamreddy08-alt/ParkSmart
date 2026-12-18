
import { auth } from "./firebase.js";

import {
    onAuthStateChanged,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

document.addEventListener("DOMContentLoaded", () => {

    const loginButton = document.getElementById("loginNavBtn");
    const userActions = document.querySelector(".nav-user-actions");

    if (!userActions) return;

    onAuthStateChanged(auth, user => {

        userActions.innerHTML = "";

        if (user && user.emailVerified) {

            if (loginButton) {
                loginButton.style.display = "none";
            }

            const welcome = document.createElement("span");
            welcome.className = "welcome-user";

            const displayName =
                user.displayName ||
                user.email?.split("@")[0] ||
                "User";

            welcome.textContent = `Welcome, ${displayName}`;

            const logoutButton = document.createElement("button");
            logoutButton.type = "button";
            logoutButton.className = "logout-btn";
            logoutButton.textContent = "Logout";

            logoutButton.addEventListener("click", async () => {

                logoutButton.disabled = true;
                logoutButton.textContent = "Logging out...";

                try {
                    await signOut(auth);
                    window.location.href = "login.html";

                } catch (error) {
                    console.error("Logout error:", error);
                    alert("Logout failed. Please try again.");

                    logoutButton.disabled = false;
                    logoutButton.textContent = "Logout";
                }
            });

            userActions.appendChild(welcome);
            userActions.appendChild(logoutButton);

        } else {

            if (loginButton) {
                loginButton.style.display = "inline-block";
            }

            const signupButton = document.createElement("a");
            signupButton.href = "signup.html";
            signupButton.className = "nav-btn";
            signupButton.textContent = "Sign Up";

            userActions.appendChild(signupButton);
        }
    });
});
