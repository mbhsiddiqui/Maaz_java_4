
package utility;

import java.util.Scanner;

public class InputValidator {
    private Scanner input = new Scanner(System.in);

    public InputValidator() {}

    public int val(int min, int max) {
        int choice = 0;

        while (true) {
            try { // runs code that can crash an app
                choice = Integer.parseInt(input.nextLine()); // reads the input as a string and converts it to an integer
                if(choice >= min && choice <= max) {
                    break; // returns 1, 2 or 3
                }
                else {
                    System.out.printf("Enter a number from %d to %d.%n", min, max);
                    choice = 0;
                }
            }
            catch(NumberFormatException e) { // catches errors
                System.out.println("Enter a whole number.");
                    choice = 0;
            }
        }

        return choice;
    } // val()

} // class