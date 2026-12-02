const express = require("express");
const Checkout = require("../models/Checkout");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const Order = require("../models/Order");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// @route POST /api/checkout
// @desc Create a new checkout session
// @access Private
// `protect` verifies the user's token before this handler runs, so req.user
// contains the account that owns this checkout.
router.post("/", protect, async (req, res) => {
  // The client sends the items and order details collected during checkout.
  const { checkoutItems, shippingAddress, paymentMethod, totalPrice } =
    req.body;

  // A checkout without items cannot be turned into a meaningful order.
  if (!checkoutItems || checkoutItems.length === 0) {
    return res.status(400).json({ message: "No Items in Checkout" });
  }

  try {
    // Create() makes a Mongoose document and saves it to MongoDB.
    // The payment fields start as unpaid until the payment route confirms payment.
    const newCheckout = await Checkout.create({
      user: req.user._id,
      checkoutItems,
      shippingAddress,
      paymentMethod,
      totalPrice,
      paymentStatus: "Pending",
      isPaid: false,
    });

    // Return the saved checkout and 201 status to show a resource was created.
    console.log(`Checkout created for user: ${req.user._id}`);
    return res.status(201).json(newCheckout);
  } catch (error) {
    // Database or validation errors are logged and returned as a server error.
    console.error("Error creating checkout:", error);
    return res.status(500).json({ message: "Error creating checkout" });
  }
});

// @route PUT /api/checkout:id/pay
// @desc Update checkout to mark as paid after succesful payment
// @access Private
// The :id path parameter identifies which checkout should be updated.
router.put("/:id/pay", protect, async (req, res) => {
  // These values come from the payment provider/client after payment processing.
  const { paymentStatus, paymentDetails } = req.body;

  try {
    // findById queries MongoDB and returns the matching Checkout document or null.
    const checkout = await Checkout.findById(req.params.id);

    if (!checkout) {
      // Stop here if the supplied checkout ID does not exist.
      return res.status(404).json({ message: "Checkout Not Found" });
    }

    // Only the exact "paid" status is accepted as confirmation.
    if (paymentStatus === "paid") {
      // Update the in-memory Mongoose document with the payment result.
      checkout.isPaid = true;
      checkout.paymentStatus = paymentStatus;
      checkout.paymentDetails = paymentDetails;
      checkout.paidAt = Date.now();
      // Persist those changes to MongoDB before returning the updated document.
      await checkout.save();

      res.status(200).json(checkout);
    } else {
      res.status(400).json({ message: "Invalid Payment Status" });
    }
  } catch (error) {
    // Catch errors from the database lookup or save operation.
    console.error(error);
    res.status(500).json({ message: "Server Error on Paymeny" });
  }
});


// @route POST /api/checkout/:if/finalize
// @desc Finalize checkout and convert to an order after payment confirmation
// @access Private
// This route is intended to turn a paid checkout into a permanent Order document.
router.post("/:id/finalize", protect, async (req, res) => {
  try {
    // Load the checkout document whose ID appears in the URL.
    const checkout = await Checkout.findById(req.params.id);

    if (!checkout) {
      // If no checkout exists, return 404 and stop processing this request.
      return res.status(404).json({ message: "Checkout Not Found" });
    }

    // Make sure the checkout belongs to the logged-in user.
    if (checkout.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Not Authorized" });
    }

    // NOTE: The following logic was previously inside the "not found" branch,
    // after the return above, so it could never run. It is now outside this
    // branch to finalize a checkout that was actually found.
    if (checkout.isPaid && !checkout.isFinalized) {
      // Create a separate Order document using the checkout's purchase details.
      // The Order is the record used to track fulfillment after payment.
      const finalOrder = await Order.create({
        user: checkout.user,
        // Check the Checkout schema: its item list is named checkoutItems,
        // not orderItems, so this field may not contain the purchased items.
        orderItems: checkout.checkoutItems,
        shippingAddress: checkout.shippingAddress,
        paymentMethod: checkout.paymentMethod,
        totalPrice: checkout.totalPrice,
        isPaid: true,
        paidAt: checkout.paidAt,
        isDelivered: false,
        paymentStatus: "paid",
        // NOTE: "cheeckout" was misspelled; this name was not defined and would
        // throw a ReferenceError if order creation reached this line.
        paymentDetails: checkout.paymentDetails,
      });

      // Record that this checkout has already been converted into an order.
      checkout.isFinalized = true;
      checkout.finalizedAt = Date.now();
      await checkout.save();

      // Remove the user's cart now that its items have become an order.
      await Cart.findOneAndDelete({ user: checkout.user });
      return res.status(201).json(finalOrder);

    } else if (checkout.isFinalized) {
      // Prevent the same checkout from creating another order.
      return res.status(400).json({ message: "Checkout Already Finalized" });

    } else {
      // Payment must be recorded before a checkout can become an order.
      return res.status(400).json({ message: "Checkout Is Not Paid" });
    }

  } catch (error) {
    // Handle database, validation, or other errors during finalization.
    console.error(error);
    return res.status(500).json({message: "Server Error"});
  }
});


module.exports = router;
