const express = require("express");
const Cart = require("../models/Cart");
const Product = require("../models/Product");
const { protect } = require("../middleware/authMiddleware");

const router = express.Router();

// Find a cart by its owner. A Mongoose findOne query returns a cart document,
// or null when no matching cart exists.
const getCart = async (userId, guestId) => {
  if (userId) {
    return await Cart.findOne({ user: userId });
  } else if (guestId) {
    return await Cart.findOne({ guestId: guestId });
  }

  // There is no cart to look up if neither kind of owner ID was provided.
  return null;
};

// @route POST /api/cart
// @desc Add a product to the cart for a guest or logged in User
// @access Public
router.post("/", async (req, res) => {
  // Destructure the product, selected options, and cart owner's ID from the JSON body.
  const { productId, quantity, size, color, guestId, userId } = req.body;

  try {
    // Query MongoDB for this product. Its document provides the current name,
    // image, and price that will be stored with the cart item.
    const product = await Product.findById(productId);

    if (!product) {
      // Do not create a cart item for a product ID that is not in the database.
      return res.status(404).json({ message: "Product Not Found" });
    }

    // Reuse the owner's existing cart when one exists; otherwise create one below.
    let cart = await getCart(userId, guestId);

    // Existing cart: update its products array and save the changed document.
    if (cart) {
      // A variant is identified by product ID plus size and color, so selecting
      // different options creates a separate entry for the same product.
      const productIndex = cart.products.findIndex(
        (p) =>
          p.productId.toString() === productId &&
          p.size === size &&
          p.color === color,
      );

      if (productIndex > -1) {
        // Increase the quantity on the matching embedded cart item.
        cart.products[productIndex].quantity += quantity;
      } else {
        // Add a new embedded item, copying product details and the chosen options.
        cart.products.push({
          productId,
          name: product.name,
          image: product.images[0].url,
          price: product.price,
          size,
          color,
          quantity,
        });
      }

      // Add each item's line total (price multiplied by quantity) to get the cart total.
      cart.totalPrice = cart.products.reduce(
        (acc, item) => acc + item.price * item.quantity,
        0,
      );

      // .save() persists changes made to this Mongoose document in MongoDB.
      await cart.save();
      return res.status(200).json(cart);
    } else {
      // Cart.create() builds and saves a new cart document in one step.
      // A user cart stores the user ID; a guest cart stores a guest ID instead.
      const newCart = await Cart.create({
        user: userId ? userId : undefined,
        guestId: guestId ? guestId : "guest_" + new Date().getTime(),
        products: [
          {
            productId,
            name: product.name,
            image: product.images[0].url,
            price: product.price,
            size,
            color,
            quantity,
          },
        ],
        totalPrice: product.price * quantity,
      });

      return res.status(201).json(newCart);
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server Error" });
  }
});

// @route PUT /api/cart
// @desc Update product quanitity in the cart for a guest or logged-in user
// @access Public
router.put("/", async (req, res) => {
  // The client sends the owner ID and the exact product variant in the JSON body.
  const { productId, quantity, size, color, guestId, userId } = req.body;

  try {
    // Load the cart document so its products array can be changed and saved.
    let cart = await getCart(userId, guestId);
    if (!cart) return res.status(404).json({ message: "Cart not found" });

    // Find the array position of the item matching product ID, size, and color.
    const productIndex = cart.products.findIndex(
      (p) =>
        p.productId.toString() === productId &&
        p.size === size &&
        p.color === color,
    );

    if (productIndex > -1) {
      // A positive quantity replaces the current quantity rather than adding to it.
      if (quantity > 0) {
        cart.products[productIndex].quantity = quantity;
      } else {
        // splice(index, 1) removes that one item when quantity is zero or less.
        cart.products.splice(productIndex, 1);
      }

      // Recalculate the total because the quantity or products array has changed.
      cart.totalPrice = cart.products.reduce(
        (acc, item) => acc + item.price * item.quantity,
        0,
      );
      // Persist the in-memory document changes, then return the updated cart.
      await cart.save();
      return res.status(200).json(cart);
    } else {
      return res.status(404).json({ message: "Product Not Found in Cart" });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server Error" });
  }
});

// @route DELETE /api/cart
// @desc Remove a product from the cart
// @access Public
router.delete("/", async (req, res) => {
  // The request body identifies both the cart owner and which product variant to remove.
  const { productId, size, color, guestId, userId } = req.body;
  try {
    // Load the cart document before editing its products array.
    let cart = await getCart(userId, guestId);

    if (!cart) return res.status(404).json({ message: "Cart Not Found" });

    // Find the exact variant; the same product can appear with different options.
    const productIndex = cart.products.findIndex(
      (p) =>
        p.productId.toString() === productId &&
        p.size === size &&
        p.color === color,
    );

    if (productIndex > -1) {
      // Remove only the matching array entry, then update the total below.
      cart.products.splice(productIndex, 1);

      // Sum the remaining items' line totals to keep totalPrice in sync.
      cart.totalPrice = cart.products.reduce(
        (acc, item) => acc + item.price * item.quantity,
        0,
      );
      // Save the changed Mongoose document and send it back to the client.
      await cart.save();
      return res.status(200).json(cart);
    } else {
      return res.status(404).json({ message: "Product Not Found in Cart" });
    }
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: "Server Error on Cart Delete" });
  }
});

// @route Get /api/cart
// @desc Get logged-in user's or guest user's cart
// @access Public
router.get("/", async (req, res) => {
  // For a GET request, owner IDs are read from the URL query string,
  // for example: /api/cart?guestId=guest_123.
  const { userId, guestId } = req.query;

  try {
    // Reuse the helper to look up either a user cart or a guest cart.
    const cart = await getCart(userId, guestId);
    if (cart) {
      res.json(cart);
    } else {
      res.status(404).json({ message: "Cart Not Found" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
});

// @route POST /api/cart/merge
// @desc Merge guest cart into user cart on login
// @access Private
router.post("/merge", protect, async (req, res) => {
  // protect verifies the login token and puts the authenticated user on req.user.
  const { guestId } = req.body;

  try {
    // Fetch the guest's cart and the signed-in user's cart as Mongoose documents.
    // These can then be edited and saved with .save().
    const guestCart = await Cart.findOne({ guestId });
    const userCart = await Cart.findOne({ user: req.user._id });

    if (guestCart) {
      if (guestCart.products.length === 0) {
        // An empty guest cart has nothing to transfer.
        return res.status(400).json({ message: "Guest Cart is Empty" });
      }

      if (userCart) {
        // Both carts exist: move each guest item into the user's cart.
        guestCart.products.forEach((guestItem) => {
          // Match by product and selected options so matching variants combine.
          const productIndex = userCart.products.findIndex(
            (item) =>
              item.productId.toString() === guestItem.productId.toString() &&
              item.size === guestItem.size &&
              item.color === guestItem.color,
          );

          if (productIndex > -1) {
            // If the user already has this variant, add the guest quantity to it.
            userCart.products[productIndex].quantity += guestItem.quantity;
          } else {
            // Otherwise, append the guest item to the user's products array.
            userCart.products.push(guestItem);
          }
        });

        // Recalculate the total after all guest items have been merged.
        userCart.totalPrice = userCart.products.reduce(
          (acc, item) => acc + item.price * item.quantity,
          0,
        );
        await userCart.save();

        // The guest cart is no longer needed after a successful merge.
        try {
          await Cart.findOneAndDelete({ guestId });
        } catch (error) {
          console.error("Error Deleting Guest Cart:", error);
        }
        res.status(200).json(userCart);
      } else {
        // If there is no existing user cart, keep the guest cart's items and
        // change its owner fields so it becomes the authenticated user's cart.
        guestCart.user = req.user._id;
        guestCart.guestId = undefined;
        await guestCart.save();

        res.status(200).json(guestCart);
      }
    } else {
      if (userCart) {
        // If the guest cart is already gone, return the user's cart if it exists.
        return res.status(200).json(userCart);
      }
      res.status(404).json({ message: "Guest Cart Not Found" });
    }
  } catch (error) {
    console.error(error);
    res.status(500).json({ message: "Server Error" });
  }
});

module.exports = router;
