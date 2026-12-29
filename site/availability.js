/* SALTY'S CALENDAR: this is the only file to edit when dates change.

   Add one line per booking: ["check-in", "check-out"],
   Dates are year-month-day. The check-out day stays open for the next guest.

   Example:
     ["2027-02-10", "2027-02-15"],

   Then change "updated" to today's date and upload the site folder to Netlify. */

window.SALTYS = {
  updated: "",            // e.g. "2027-01-05". Leave "" until the list below is filled in.
  booked: [

  ],

  minNights: 3,
  nightly: 400,
  weekly: 2400,
  email: "tropic.aldo@yahoo.com",
  phone: "+14062180082"
};
