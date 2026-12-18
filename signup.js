
import { auth } from "./firebase.js";

import {
    createUserWithEmailAndPassword,
    updateProfile,
    sendEmailVerification,
    signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";


document.addEventListener("DOMContentLoaded", function () {

    const signupForm = document.getElementById("signupForm");
    const signupMessage = document.getElementById("signupMessage");
    const signupButton = document.getElementById("signupSubmitBtn");

    if (!signupForm || !signupMessage) {
        console.error("Signup form elements not found.");
        return;
    }


    function showMessage(message, color = "red") {
        signupMessage.textContent = message;
        signupMessage.style.color = color;
    }


    // ==========================
    // SIGNUP FUNCTION
    // ==========================

    signupForm.addEventListener("submit", async function (event) {

        event.preventDefault();

        const name = document.getElementById("signupName").value.trim();
        const email = document.getElementById("signupEmail").value.trim();
        const password = document.getElementById("signupPassword").value;
        const confirmPassword = document.getElementById("confirmPassword").value;


        // NAME VALIDATION
        if (name.length < 2) {
            showMessage("Please enter your full name.");
            return;
        }


        // PASSWORD VALIDATION
        if (password.length < 6) {
            showMessage("Password must contain at least 6 characters.");
            return;
        }


        // CONFIRM PASSWORD
        if (password !== confirmPassword) {
            showMessage("Passwords do not match!");
            return;
        }


        if (signupButton) {
            signupButton.disabled = true;
            signupButton.textContent = "Creating Account...";
        }


        showMessage("Creating your ParkSmart account...", "blue");


        try {

            // CREATE FIREBASE ACCOUNT
            const userCredential = await createUserWithEmailAndPassword(
                auth,
                email,
                password
            );

            const user = userCredential.user;


            // SAVE DISPLAY NAME
            await updateProfile(user, {
                displayName: name
            });


            // SEND VERIFICATION EMAIL
            await sendEmailVerification(user);


            // SIGN OUT UNTIL EMAIL IS VERIFIED
            await signOut(auth);


            showMessage(
                "Account created successfully! A verification link has been sent to your email. Please verify it before logging in.",
                "green"
            );


            signupForm.reset();


            // REDIRECT TO LOGIN
            setTimeout(function () {
                window.location.href = "login.html";
            }, 3500);


        } catch (error) {

            console.error("Signup error:", error);


            switch (error.code) {

                case "auth/email-already-in-use":
                    showMessage("This email is already registered. Please login.");
                    break;

                case "auth/invalid-email":
                    showMessage("Please enter a valid email address.");
                    break;

                case "auth/weak-password":
                    showMessage("Please choose a stronger password.");
                    break;

                case "auth/network-request-failed":
                    showMessage("Network error. Please check your internet connection.");
                    break;

                case "auth/too-many-requests":
                    showMessage("Too many attempts. Please try again later.");
                    break;

                default:
                    showMessage("Unable to create account. Please try again.");
            }

        } finally {

            if (signupButton) {
                signupButton.disabled = false;
                signupButton.textContent = "Create Account";
            }

        }

    });

});
