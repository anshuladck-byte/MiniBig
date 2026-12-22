# Campus | Three-minute demo

## Before connecting the projector

- If the app is stopped, double-click **Start-MiniBig.bat** once. Keep both server windows open. Open [Campus](http://localhost:5173) in a normal window and a private window.
- Sign in with two different registered student accounts ahead of time. New registrations need working email delivery and internet access for the OTP.
- In both windows, enable **Settings → Hide my USN**. This covers the dashboard and navigation only. Keep profile pages, contact details, payment QR codes and email inboxes off the projector.
- Rehearse the ride flow once with your teammate. Use only contact details you both agree to display, or stop before submitting the booking. Cancel any rehearsal listings afterward.

## 0:00 – 0:30 | Open the dashboard

“Imagine you need a lift home after class. Someone on campus has an empty seat, but their message is buried in a group chat. Campus shows what’s available, how much it costs and whether you can still book it. We use the same idea for home-cooked meals and writing services.”

Point to the availability counts. The dashboard separates other students’ listings from your own activity.

## 0:30 – 1:45 | Show a seat change hands

1. In the driver's window, open **Campus Rides → Offer a ride**. Choose a bike to show the single passenger seat. Switch to a car and offer three seats from Main Gate to Railway Station, ₹40 per seat, departing later today.
2. In the passenger's window, open Campus Rides and find the route. Select **Book a ride**. One seat costs ₹40.
3. After booking, return to the driver's **My rides** and refresh. Point out the two remaining seats. Cancel the passenger booking and refresh to show all three available again.
4. Cancel the demo ride after the presentation.

If you have only one account, show the vehicle rules and price in the form. Skip the booking and move on to the other services.

## 1:45 – 2:30 | Explain the other two services

- **Tiffins** — Show the photo and price fields. A ₹100 meal plus the 5% fee comes to ₹105. Explain that the seller checks payment manually. A sold meal leaves the available list.
- **Writing** — Show a request for ten pages at ₹10 per page. With a 2% fee the total is ₹102. The split option gives two ₹51 payments. Point out the drawing requirement and deadline. Both participants must mark the work complete.

## 2:30 – 3:00 | Explain the implementation

“React and TypeScript handle the screens. FastAPI checks the signed-in student and applies the booking rules. SQLite stores the records, so refreshing the page keeps the booking. The most important part is that each service has its own completion rule. A ride runs out of seats, a meal sells once, and a writing job needs agreement from both sides.”

If asked, show the [local API documentation](http://127.0.0.1:8000/docs). This demo runs locally. UPI confirmation is manual. Automatic bank verification, commission settlement and cloud hosting are future work.
