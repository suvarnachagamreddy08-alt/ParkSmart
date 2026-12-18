
import { auth } from "./firebase.js";

import {
    signInWithEmailAndPassword,
    sendPasswordResetEmail,
    sendEmailVerification,
    reload,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";


document.addEventListener("DOMContentLoaded", function () {

    const loginForm = document.getElementById("loginForm");
    const loginMessage = document.getElementById("loginMessage");
    const forgotPassword = document.getElementById("forgotPassword");
    const loginButton = document.getElementById("loginSubmitBtn");

    if (!loginForm || !loginMessage) {
        console.error("Login form elements not found.");
        return;
    }


    function showMessage(message, color = "red") {
        loginMessage.textContent = message;
        loginMessage.style.color = color;
    }


    // ==========================
    // LOGIN FUNCTION
    // ==========================

    loginForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;

        if (!email || !password) {
            showMessage("Please enter your email and password.");
            return;
        }

        if (loginButton) {
            loginButton.disabled = true;
            loginButton.textContent = "Please wait...";
        }

        showMessage("Checking your account...", "blue");

        try {

            const userCredential = await signInWithEmailAndPassword(
                auth,
                email,
                password
            );

            const user = userCredential.user;

            await reload(user);

            if (!user.emailVerified) {

                try {
                    await sendEmailVerification(user);
                } catch (verificationError) {
                    console.error(verificationError);
                }

                await signOut(auth);

                showMessage(
                    "Your email is not verified. Check your Gmail Inbox and Spam folder for the verification link."
                );

                return;
            }


            showMessage(
                "Login successful! Welcome to ParkSmart.",
                "green"
            );

            setTimeout(function () {
                window.location.href = "index.html";
            }, 1000);


        } catch (error) {

            console.error("Login error:", error);

            switch (error.code) {

                case "auth/invalid-email":
                    showMessage("Please enter a valid email address.");
                    break;

                case "auth/invalid-credential":
                case "auth/wrong-password":
                case "auth/user-not-found":
                    showMessage("Incorrect email or password.");
                    break;

                case "auth/too-many-requests":
                    showMessage(
                        "Too many attempts. Please try again later."
                    );
                    break;

                case "auth/network-request-failed":
                    showMessage(
                        "Network error. Please check your internet connection."
                    );
                    break;

                default:
                    showMessage(
                        "Login failed. Please try again."
                    );
            }

        } finally {

            if (loginButton) {
                loginButton.disabled = false;
                loginButton.textContent = "↪ Login";
            }

        }

    });


    // ==========================
    // FORGOT PASSWORD
    // ==========================

    if (forgotPassword) {

        forgotPassword.addEventListener("click", async function (event) {

            event.preventDefault();

            const email = document.getElementById("loginEmail").value.trim();

            if (!email) {
                showMessage(
                    "Please enter your registered email address first."
                );
                document.getElementById("loginEmail").focus();
                return;
            }

            try {

                showMessage("Sending password reset link...", "blue");

                await sendPasswordResetEmail(auth, email);

                showMessage(
                    "Password reset link sent! Please check your email.",
                    "green"
                );

            } catch (error) {

                console.error("Password reset error:", error);

                if (error.code === "auth/invalid-email") {
                    showMessage("Please enter a valid email address.");
                } else if (error.code === "auth/too-many-requests") {
                    showMessage("Too many requests. Please try again later.");
                } else {
                    showMessage(
                        "Unable to send reset email. Please try again."
                    );
                }

            }

        });

    }

});
